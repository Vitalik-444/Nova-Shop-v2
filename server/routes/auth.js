const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { withTransaction } = require('../db');
const { db, roleToApi, escapeHtml, UNIQUE_VIOLATION } = require('../lib/mapping');
const { sendMail } = require('../mailer');
const router = express.Router();

const publicUser = u => ({
    id: u.id,
    name: u.full_name,
    email: u.email,
    role: roleToApi(u.role),
    phone: u.phone || '',
    avatarUrl: u.avatar_url || '',
    city: u.city || '',
    address: u.address || '',
    settings: (typeof u.settings === 'object' && u.settings !== null) ? u.settings : {
        notifications_order: true,
        notifications_promo: false,
        currency: 'USD',
        language: 'uk'
    }
});

const handle = fn => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        console.error('Auth Error:', error);
        return res.status(500).json({ success: false, message: 'Ошибка сервера' });
    }
};

router.get('/verify-reset-token', handle(async (req, res) => {
    const body = req.body || {};
    const token = typeof (req.query.token ?? body.token) === 'string'
        ? (req.query.token ?? body.token).trim().toLowerCase()
        : '';
    if (!/^[a-f0-9]{64}$/i.test(token)) {
        return res.json({ success: true, valid: false });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const validToken = await db.query(`
        SELECT 1 FROM password_reset_tokens
        WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
        LIMIT 1
    `, [tokenHash]);
    return res.json({ success: true, valid: validToken.rowCount > 0 });
}));

router.post('/request-password-reset', handle(async (req, res) => {
    const body = req.body || {};
            const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
            if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                return res.status(422).json({ success: false, message: 'Введіть коректну email-адресу' });
            }

            const genericMessage = 'Якщо акаунт із цією адресою існує, ми надішлемо посилання для зміни пароля.';
            const { rows } = await db.query(
                'SELECT id, full_name, email, settings FROM users WHERE LOWER(email) = $1 LIMIT 1',
                [email]
            );
            const user = rows[0];
            if (!user) {
                console.info('[PasswordReset] No account matched the request.');
                return res.json({ success: true, message: genericMessage });
            }

            const recent = await db.query(`
                SELECT 1 FROM password_reset_tokens
                WHERE user_id = $1 AND used_at IS NULL AND created_at > now() - interval '5 minutes'
                LIMIT 1
            `, [user.id]);
            if (recent.rowCount) {
                console.info(`[PasswordReset] Request throttled for user id ${user.id}.`);
                return res.json({ success: true, message: genericMessage });
            }

            const baseUrl = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL ||
                (process.env.NODE_ENV === 'production' ? '' : `${req.protocol}://${req.get('host')}`);
            if (!baseUrl) {
                console.error('Password reset email not sent: APP_URL / RENDER_EXTERNAL_URL is not configured');
                return res.json({ success: true, message: genericMessage });
            }

            const token = crypto.randomBytes(32).toString('hex');
            const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
            await db.query('UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [user.id]);
            await db.query(`
                INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
                VALUES ($1, $2, now() + interval '30 minutes')
            `, [tokenHash, user.id]);
            await db.query(`
                DELETE FROM password_reset_tokens
                WHERE created_at < now() - interval '2 days'
            `);

            const resetUrl = `${baseUrl.replace(/\/+$/, '')}/#/reset-password?token=${token}`;
            const isEn = (user.settings && user.settings.language === 'en');
            const subject = isEn ? 'NovaShop: Password Reset' : 'NovaShop: зміна пароля';
            const html = isEn ? `
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:12px;background:#ffffff;">
                    <h2 style="color:#00A046;margin-top:0;">NovaShop — Password Reset</h2>
                    <p style="font-size:15px;color:#333;">We received a request to reset your account password.</p>
                    <p style="margin:24px 0;"><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#00A046;color:#fff;text-decoration:none;border-radius:8px;">Set a new password</a></p>
                    <p style="font-size:14px;color:#555;">This link is valid for 30 minutes and can only be used once. If you did not request this, please ignore this email.</p>
                </div>
            ` : `
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:12px;background:#ffffff;">
                    <h2 style="color:#00A046;margin-top:0;">NovaShop — зміна пароля</h2>
                    <p style="font-size:15px;color:#333;">Ми отримали запит на зміну пароля вашого акаунта.</p>
                    <p style="margin:24px 0;"><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#00A046;color:#fff;text-decoration:none;border-radius:8px;">Задати новий пароль</a></p>
                    <p style="font-size:14px;color:#555;">Посилання діє 30 хвилин і може бути використане лише один раз. Якщо ви не надсилали запит, проігноруйте цей лист.</p>
                </div>
            `;

            try {
                const mailResult = await sendMail(user.email, user.full_name, subject, html);
                if (mailResult?.messageId && !mailResult.simulated) {
                    console.info(`[PasswordReset] Mail provider accepted the message for user id ${user.id}.`);
                } else {
                    await db.query('DELETE FROM password_reset_tokens WHERE token_hash = $1', [tokenHash]);
                    console.error(
                        'Password reset email was not delivered:',
                        mailResult?.error || (mailResult?.simulated ? 'mail provider not configured (simulated)' : 'unknown error')
                    );
                }
            } catch (mailError) {
                await db.query('DELETE FROM password_reset_tokens WHERE token_hash = $1', [tokenHash]).catch(() => {});
                console.error('Password reset email error:', mailError.message);
            }

            return res.json({ success: true, message: genericMessage });
}));

router.post('/reset-password', handle(async (req, res) => {
    const body = req.body || {};
            const token = typeof body.token === 'string' ? body.token.trim().toLowerCase() : '';
            const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
            if (!/^[a-f0-9]{64}$/i.test(token)) {
                return res.status(422).json({ success: false, message: 'Посилання для зміни пароля некоректне або застаріле.' });
            }
            if (newPassword.length < 6 || Buffer.byteLength(newPassword, 'utf8') > 72) {
                return res.status(422).json({ success: false, message: 'Пароль має містити щонайменше 6 символів і не більше 72 байтів.' });
            }

            const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
            const validToken = await db.query(`
                SELECT 1 FROM password_reset_tokens
                WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
                LIMIT 1
            `, [tokenHash]);
            if (!validToken.rowCount) {
                return res.status(400).json({ success: false, message: 'Посилання для зміни пароля недійсне або застаріле.' });
            }

            const passwordHash = await bcrypt.hash(newPassword, 10);
            const userId = await withTransaction(async client => {
                const { rows } = await client.query(`
                    SELECT user_id FROM password_reset_tokens
                    WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
                    FOR UPDATE
                `, [tokenHash]);
                if (!rows.length) return null;

                const id = rows[0].user_id;
                await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, id]);
                await client.query('UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [id]);
                return id;
            });

            if (!userId) return res.status(400).json({ success: false, message: 'Посилання для зміни пароля недійсне або застаріле.' });
            return res.json({ success: true, message: 'Пароль змінено. Тепер можна увійти.' });
}));

router.post('/register', handle(async (req, res) => {
    const body = req.body || {};
            const name = (body.name || '').trim();
            const email = (body.email || '').trim().toLowerCase();
            const password = body.password || '';

            if (!name || !email || !password) return res.status(422).json({ success: false, message: 'Заполните все поля' });
            if (password.length < 6 || Buffer.byteLength(password, 'utf8') > 72) {
                return res.status(422).json({ success: false, message: 'Минимум 6 символов (не более 72 байт)' });
            }

            const existing = await db.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [email]);
            if (existing.rows.length) return res.status(409).json({ success: false, message: 'Email уже зарегистрирован' });

            const passwordHash = await bcrypt.hash(password, 10);
            let created;
            try {
                created = await db.query(
                    `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, 'buyer')
                     RETURNING id, full_name, email, role, phone, avatar_url, city, address, settings`, [name, email, passwordHash]);
            } catch (e) {
                if (e.code === UNIQUE_VIOLATION) return res.status(409).json({ success: false, message: 'Email уже зарегистрирован' });
                throw e;
            }

            const user = publicUser(created.rows[0]);
            req.session.user_id = user.id;
            req.session.role = user.role;

            // Відправляємо вітальний лист
            try {
                const isEn = (user.settings && user.settings.language === 'en');
                const safeName = escapeHtml(user.name);
                const safeEmail = escapeHtml(user.email);
                const subject = isEn ? 'Welcome to NovaShop!' : 'Ласкаво просимо до NovaShop!';
                const html = isEn ? `
                    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:12px;background:#ffffff;">
                        <h2 style="color:#00A046;margin-top:0;">Welcome to NovaShop!</h2>
                        <p style="font-size:15px;color:#333;">Hello, <b>${safeName}</b>!</p>
                        <p style="font-size:14px;line-height:1.6;color:#555;">Your account has been successfully created. You can now browse our catalog, make orders, and manage your profile.</p>
                        <p style="font-size:14px;color:#333;">Your login email: <b>${safeEmail}</b></p>
                        <hr style="border:none;border-top:1px solid #eee;margin:20px 0;" />
                        <p style="font-size:12px;color:#888;">Thank you for choosing NovaShop!</p>
                    </div>
                ` : `
                    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:12px;background:#ffffff;">
                        <h2 style="color:#00A046;margin-top:0;">Ласкаво просимо до NovaShop!</h2>
                        <p style="font-size:15px;color:#333;">Вітаємо, <b>${safeName}</b>!</p>
                        <p style="font-size:14px;line-height:1.6;color:#555;">Ваш акаунт успішно зареєстровано. Тепер ви можете замовляти товари, додавати їх в обране та налаштовувати свій профіль.</p>
                        <p style="font-size:14px;color:#333;">Ваш логін: <b>${safeEmail}</b></p>
                        <hr style="border:none;border-top:1px solid #eee;margin:20px 0;" />
                        <p style="font-size:12px;color:#888;">Дякуємо, що ви з NovaShop!</p>
                    </div>
                `;
                sendMail(user.email, user.name, subject, html).catch(err => console.error('Welcome email error:', err.message));
            } catch (e) {
                console.error('Welcome email failed:', e.message);
            }

            return res.json({ success: true, user });
}));

router.post('/login', handle(async (req, res) => {
    const body = req.body || {};
            const email = (body.email || '').trim().toLowerCase();
            const password = body.password || '';
            if (!email || !password) return res.status(422).json({ success: false, message: 'Заполните все поля' });

            const { rows } = await db.query('SELECT id, full_name, email, password_hash, role, phone, avatar_url, city, address, settings FROM users WHERE email = $1 LIMIT 1', [email]);
            const user = rows[0];

            if (!user || !(await bcrypt.compare(password, user.password_hash))) {
                return res.status(401).json({ success: false, message: 'Неверный Email или пароль' });
            }

            req.session.user_id = user.id;
            req.session.role = roleToApi(user.role);
            return res.json({ success: true, user: publicUser(user) });
}));

router.get('/me', handle(async (req, res) => {
            if (!req.session.user_id) return res.json({ success: true, user: null });

            const { rows } = await db.query('SELECT id, full_name, email, role, phone, avatar_url, city, address, settings FROM users WHERE id = $1 LIMIT 1', [req.session.user_id]);
            const user = rows[0];
            if (user) req.session.role = roleToApi(user.role);
            return res.json({ success: true, user: user ? publicUser(user) : null });
}));

router.patch('/profile', handle(async (req, res) => {
    const body = req.body || {};
            if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Не авторизовано' });

            const name = (body.name || '').trim();
            const phone = (body.phone || '').trim();
            const avatarUrl = (body.avatarUrl || '').trim();
            const city = (body.city || '').trim();
            const address = (body.address || '').trim();

            if (!name) return res.status(422).json({ success: false, message: 'Ім\'я обов\'язкове' });

            const { rows } = await db.query(
                `UPDATE users
                 SET full_name = $1, phone = $2, avatar_url = $3, city = $4, address = $5
                 WHERE id = $6
                 RETURNING id, full_name, email, role, phone, avatar_url, city, address, settings`,
                [name, phone, avatarUrl, city, address, req.session.user_id]
            );

            if (!rows.length) return res.status(404).json({ success: false, message: 'Користувача не знайдено' });

            return res.json({ success: true, user: publicUser(rows[0]), message: 'Профіль успішно оновлено' });
}));

router.patch('/settings', handle(async (req, res) => {
    const body = req.body || {};
            if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Не авторизовано' });

            const settings = body.settings;
            if (!settings || typeof settings !== 'object') {
                return res.status(422).json({ success: false, message: 'Некоректні налаштування' });
            }

            const { rows } = await db.query(
                `UPDATE users
                 SET settings = COALESCE(settings, '{}'::jsonb) || $1::jsonb
                 WHERE id = $2
                 RETURNING id, full_name, email, role, phone, avatar_url, city, address, settings`,
                [JSON.stringify(settings), req.session.user_id]
            );

            if (!rows.length) return res.status(404).json({ success: false, message: 'Користувача не знайдено' });

            return res.json({ success: true, user: publicUser(rows[0]), message: 'Налаштування збережено' });
}));

router.post('/change-password', handle(async (req, res) => {
    const body = req.body || {};
            if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Не авторизовано' });

            const oldPassword = body.oldPassword || '';
            const newPassword = body.newPassword || '';

            if (!oldPassword || !newPassword) {
                return res.status(422).json({ success: false, message: 'Заповніть усі поля' });
            }
            if (newPassword.length < 6 || Buffer.byteLength(newPassword, 'utf8') > 72) {
                return res.status(422).json({ success: false, message: 'Новий пароль має бути від 6 символів і не більше 72 байтів' });
            }

            const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1 LIMIT 1', [req.session.user_id]);
            if (!rows.length) return res.status(404).json({ success: false, message: 'Користувача не знайдено' });

            const valid = await bcrypt.compare(oldPassword, rows[0].password_hash);
            if (!valid) {
                return res.status(400).json({ success: false, message: 'Поточний пароль введено неправильно' });
            }

            const newHash = await bcrypt.hash(newPassword, 10);
            await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.session.user_id]);

            return res.json({ success: true, message: 'Пароль успішно змінено' });
}));

router.post('/send-test-email', handle(async (req, res) => {
    const body = req.body || {};
            if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Не авторизовано' });

            const { rows } = await db.query('SELECT full_name, email, settings FROM users WHERE id = $1 LIMIT 1', [req.session.user_id]);
            if (!rows.length) return res.status(404).json({ success: false, message: 'Користувача не знайдено' });

            const u = rows[0];
            const lang = (body.language || req.query.language || (u.settings && u.settings.language)) === 'en' ? 'en' : 'uk';
            const isEn = lang === 'en';

            const safeFullName = escapeHtml(u.full_name);
            const subject = isEn ? 'NovaShop: Test Notification' : 'NovaShop: Тестове повідомлення';
            const html = isEn ? `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 12px; background: #ffffff;">
                    <h2 style="color: #00A046; margin-top: 0;">NovaShop: Test Notification</h2>
                    <p style="font-size: 15px; color: #333;">Hello, <b>${safeFullName}</b>!</p>
                    <p style="font-size: 14px; line-height: 1.6; color: #555;">This is a test notification from the NovaShop online store. If you can see this message, your email delivery (SMTP) and notification settings are configured and operating properly.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #888;">Sent from NovaShop user settings panel.</p>
                </div>
            ` : `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 12px; background: #ffffff;">
                    <h2 style="color: #00A046; margin-top: 0;">NovaShop: Тестове повідомлення</h2>
                    <p style="font-size: 15px; color: #333;">Вітаємо, <b>${safeFullName}</b>!</p>
                    <p style="font-size: 14px; line-height: 1.6; color: #555;">Це перевірочний лист від інтернет-магазину NovaShop. Якщо ви бачите цей текст, налаштування пошти (SMTP) та відправка сповіщень працюють належним чином.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #888;">Відправлено з системи налаштувань NovaShop.</p>
                </div>
            `;

            const result = await sendMail(u.email, u.full_name, subject, html);
            if (result && result.messageId) {
                return res.json({
                    success: true,
                    message: isEn ? `Email successfully sent to ${u.email}` : `Лист успішно надіслано на ${u.email}`,
                    messageId: result.messageId
                });
            } else if (result && result.simulated) {
                return res.json({
                    success: true,
                    message: isEn
                        ? `Simulation: email generated for ${u.email} (SMTP not configured in .env)`
                        : `Симуляція: лист сформовано для ${u.email} (SMTP не налаштовано в .env)`,
                    simulated: true
                });
            } else {
                return res.json({
                    success: true,
                    message: isEn ? `Verification completed for ${u.email}` : `Перевірку завершено для ${u.email}`
                });
            }
}));

router.post('/logout', handle(async (req, res) => {
    req.session.destroy(() => {});
    res.clearCookie('connect.sid');
    return res.json({ success: true });
}));

module.exports = router;
