const express = require('express');
const { withTransaction } = require('../db');
const { db, STATUS_FROM_DB, escapeHtml, getEffectivePrice } = require('../lib/mapping');
const { sendMail } = require('../mailer');
const { getProductTitle } = require('../lib/productTranslations');
const router = express.Router();

function buildOrderEmailHtml(orderId, customer, items, total, lang = 'uk') {
    const isEn = lang === 'en';
    const deliveryLabels = isEn
        ? { courier: 'Courier delivery', post: 'To post office', pickup: 'Self-pickup' }
        : { courier: "Кур'єром", post: 'До відділення пошти', pickup: 'Самовивіз' };
    const paymentLabels = isEn
        ? { card: 'Online card payment', cash: 'Cash on delivery', invoice: 'Bank invoice' }
        : { card: 'Карткою онлайн', cash: 'При отриманні', invoice: 'Рахунок для оплати' };

    let rows = '';
    for (const item of items) {
        const rawTitle = getProductTitle(item.title, lang);
        const title = escapeHtml(rawTitle || '');
        const quantity = item.quantity || 1;
        const lineTotal = (item.price || 0) * quantity;
        rows += `<tr>
            <td style="padding:10px 8px;border-bottom:1px solid #eee;color:#222;">${title}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:center;color:#444;">${quantity}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;font-weight:600;color:#111;">${lineTotal.toFixed(2)} $</td>
        </tr>`;
    }

    const safeName = escapeHtml(customer.name);
    const safeSurname = escapeHtml(customer.surname);
    const safeAddress = escapeHtml(customer.address);
    const safeCity = escapeHtml(customer.city);
    const safePostcode = escapeHtml(customer.postcode);
    const safePhone = escapeHtml(customer.phone);
    const delivery = escapeHtml(deliveryLabels[customer.delivery] || customer.delivery);
    const payment = escapeHtml(paymentLabels[customer.payment] || customer.payment);

    if (isEn) {
        return `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;color:#222;border:1px solid #e5e7eb;border-radius:12px;padding:24px;background:#ffffff;">
            <div style="border-bottom:2px solid #00A046;padding-bottom:16px;margin-bottom:20px;">
                <h1 style="color:#00A046;margin:0 0 6px;font-size:24px;">NovaShop</h1>
                <p style="margin:0;color:#6b7280;font-size:14px;">Order confirmation</p>
            </div>
            <h2 style="color:#111827;font-size:20px;margin-top:0;">Thank you for your order, ${safeName} ${safeSurname}!</h2>
            <p style="font-size:15px;line-height:1.5;color:#374151;">Your order <strong>#${orderId}</strong> has been received and is being processed.</p>
            <table style="width:100%;border-collapse:collapse;margin:20px 0;">
                <thead>
                    <tr style="background:#f9fafb;">
                        <th style="text-align:left;border-bottom:2px solid #00A046;padding:10px 8px;font-size:13px;text-transform:uppercase;color:#4b5563;">Product</th>
                        <th style="text-align:center;border-bottom:2px solid #00A046;padding:10px 8px;font-size:13px;text-transform:uppercase;color:#4b5563;">Qty</th>
                        <th style="text-align:right;border-bottom:2px solid #00A046;padding:10px 8px;font-size:13px;text-transform:uppercase;color:#4b5563;">Total</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
            <p style="text-align:right;font-size:18px;margin:16px 0 24px;">
                <span style="color:#6b7280;">Total:</span> <strong style="color:#00A046;font-size:22px;">${total.toFixed(2)} $</strong>
            </p>
            <div style="background:#f9fafb;border-radius:8px;padding:16px;border:1px solid #f3f4f6;">
                <h3 style="margin-top:0;margin-bottom:12px;font-size:16px;color:#111827;">Delivery details</h3>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#4b5563;">
                    <strong>Address:</strong> ${safeAddress}, ${safeCity}, ${safePostcode}<br>
                    <strong>Phone:</strong> ${safePhone}<br>
                    <strong>Delivery method:</strong> ${delivery}<br>
                    <strong>Payment method:</strong> ${payment}
                </p>
            </div>
            <p style="font-size:12px;color:#9ca3af;margin-top:24px;border-top:1px solid #e5e7eb;padding-top:14px;text-align:center;">
                Thank you for choosing NovaShop! If you have any questions, our 24/7 support is here to help.
            </p>
        </div>`;
    }

    return `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;color:#222;border:1px solid #e5e7eb;border-radius:12px;padding:24px;background:#ffffff;">
        <div style="border-bottom:2px solid #00A046;padding-bottom:16px;margin-bottom:20px;">
            <h1 style="color:#00A046;margin:0 0 6px;font-size:24px;">NovaShop</h1>
            <p style="margin:0;color:#6b7280;font-size:14px;">Підтвердження замовлення</p>
        </div>
        <h2 style="color:#111827;font-size:20px;margin-top:0;">Дякуємо за замовлення, ${safeName} ${safeSurname}!</h2>
        <p style="font-size:15px;line-height:1.5;color:#374151;">Ваше замовлення <strong>№${orderId}</strong> успішно прийнято та передано в обробку.</p>
        <table style="width:100%;border-collapse:collapse;margin:20px 0;">
            <thead>
                <tr style="background:#f9fafb;">
                    <th style="text-align:left;border-bottom:2px solid #00A046;padding:10px 8px;font-size:13px;text-transform:uppercase;color:#4b5563;">Товар</th>
                    <th style="text-align:center;border-bottom:2px solid #00A046;padding:10px 8px;font-size:13px;text-transform:uppercase;color:#4b5563;">К-сть</th>
                    <th style="text-align:right;border-bottom:2px solid #00A046;padding:10px 8px;font-size:13px;text-transform:uppercase;color:#4b5563;">Сума</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <p style="text-align:right;font-size:18px;margin:16px 0 24px;">
            <span style="color:#6b7280;">Разом до сплати:</span> <strong style="color:#00A046;font-size:22px;">${total.toFixed(2)} $</strong>
        </p>
        <div style="background:#f9fafb;border-radius:8px;padding:16px;border:1px solid #f3f4f6;">
            <h3 style="margin-top:0;margin-bottom:12px;font-size:16px;color:#111827;">Дані доставки</h3>
            <p style="margin:0;font-size:14px;line-height:1.6;color:#4b5563;">
                <strong>Адреса:</strong> ${safeAddress}, ${safeCity}, ${safePostcode}<br>
                <strong>Телефон:</strong> ${safePhone}<br>
                <strong>Спосіб доставки:</strong> ${delivery}<br>
                <strong>Спосіб оплати:</strong> ${payment}
            </p>
        </div>
        <p style="font-size:12px;color:#9ca3af;margin-top:24px;border-top:1px solid #e5e7eb;padding-top:14px;text-align:center;">
            Дякуємо, що обрали NovaShop! Служба підтримки працює 24/7 і завжди готова допомогти.
        </p>
    </div>`;
}

class StockError extends Error {}

router.post('/', async (req, res) => {
    const body = req.body || {};

    try {
        if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Необходимо авторизоваться' });

            const rawItems = Array.isArray(body.items) ? body.items : [];
            const customer = body.customer || {};

            if (!rawItems.length) return res.status(422).json({ success: false, message: 'Корзина пуста' });

            const requiredFields = ['name', 'surname', 'phone', 'email', 'city', 'postcode', 'address', 'delivery', 'payment'];
            for (const field of requiredFields) {
                if (!customer[field]) return res.status(422).json({ success: false, message: 'Заполните все обязательные поля' });
            }

            const email = (customer.email || '').trim().toLowerCase();
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) return res.status(422).json({ success: false, message: 'Введите корректный Email' });
            customer.email = email;

            const phone = (customer.phone || '').trim();
            const phoneDigits = phone.replace(/\D/g, '');
            const phoneRegex = /^\+?[\d\s\-()]{10,20}$/;
            const isUkrainian380 = phoneDigits.startsWith('380') && phoneDigits.length === 12;
            const isUkrainian0 = phoneDigits.startsWith('0') && phoneDigits.length === 10;
            const isInternational = !phoneDigits.startsWith('380') && !phoneDigits.startsWith('0') && phoneDigits.length >= 10 && phoneDigits.length <= 15;

            if (!phoneRegex.test(phone) || (!isUkrainian380 && !isUkrainian0 && !isInternational)) {
                return res.status(422).json({ success: false, message: 'Введите корректный номер телефона (например: +380 XX XXX XX XX)' });
            }
            customer.phone = phone;

            // позиції з однаковим id зливаємо: у order_items первинний ключ (order_id, product_id)
            const qty = new Map();
            for (const item of rawItems) {
                const id = parseInt(item.id, 10) || 0;
                if (id <= 0) continue;
                qty.set(id, (qty.get(id) || 0) + Math.max(1, parseInt(item.quantity, 10) || 1));
            }
            if (!qty.size) return res.status(422).json({ success: false, message: 'Корзина пуста' });

            let orderId, total = 0, items = [];

            try {
                await withTransaction(async client => {
                    // Блокуємо рядки товарів (FOR UPDATE) у порядку id — без гонки за залишок і без дедлоків
                    const ids = [...qty.keys()].sort((a, b) => a - b);
                    const { rows: prods } = await client.query(
                        'SELECT id, title, price, stock, attributes FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [ids]);
                    if (prods.length !== ids.length) throw new StockError('Один из товаров больше не доступен');

                    for (const p of prods) {
                        const quantity = qty.get(p.id);
                        try {
                            await client.query('SELECT check_and_reserve_stock($1, $2)', [p.id, quantity]);
                        } catch (stockErr) {
                            if (stockErr.code === '23514' || stockErr.code === 'P0002') {
                                throw new StockError(`Недостаточно товара «${p.title}» на складе: осталось ${p.stock}, в заказе ${quantity}`);
                            }
                            throw stockErr;
                        }
                        const price = getEffectivePrice(p.price, p.attributes && p.attributes.discount_percentage);
                        total += price * quantity;
                        items.push({ id: p.id, title: p.title, price, quantity });
                    }

                    // 1) замовлення, 2) позиції (ціна на момент покупки), 3) списання залишку, 4) очистка кошика
                    const order = await client.query(
                        `INSERT INTO orders (buyer_id, status, customer_data) VALUES ($1, 'pending', $2) RETURNING id`,
                        [req.session.user_id, customer]);
                    orderId = order.rows[0].id;

                    for (const it of items) {
                        await client.query(
                            'INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES ($1, $2, $3, $4)',
                            [orderId, it.id, it.quantity, it.price]);
                        await client.query('UPDATE products SET stock = stock - $2 WHERE id = $1', [it.id, it.quantity]);
                    }

                    await client.query('DELETE FROM user_cart WHERE user_id = $1', [req.session.user_id]);
                });
            } catch (e) {
                if (e instanceof StockError) return res.status(409).json({ success: false, message: e.message });
                throw e;
            }

            let emailSent = true;
            let emailError = null;
            try {
                const lang = (customer.language === 'en') ? 'en' : 'uk';
                const subject = lang === 'en'
                    ? `NovaShop — Order #${orderId} confirmed`
                    : `NovaShop — замовлення №${orderId} підтверджено`;
                const html = buildOrderEmailHtml(orderId, customer, items, total, lang);
                const result = await sendMail(customer.email, `${customer.name} ${customer.surname}`, subject, html);
                if (result && result.error) {
                    emailSent = false;
                    emailError = result.error;
                }
            } catch (mailError) {
                emailSent = false;
                emailError = mailError.message;
                console.error(`Order #${orderId} email failed: ${emailError}`);
            }

            return res.json({ success: true, order_id: orderId, email_sent: emailSent, email_error: emailError });
    } catch (error) {
        console.error('Orders Error:', error);
        return res.status(500).json({ success: false, message: 'Ошибка сервера: ' + error.message });
    }
});

router.get('/', async (req, res) => {
    try {
        if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Необходимо авторизоваться' });

        // сума замовлення береться з view order_totals
        const { rows: orders } = await db.query(
            `SELECT o.id, o.status, o.created_at,
                    COALESCE(ot.total_amount, 0) AS total
             FROM orders o
             LEFT JOIN order_totals ot ON ot.order_id = o.id
             WHERE o.buyer_id = $1
             ORDER BY o.created_at DESC, o.id DESC`, [req.session.user_id]);

        const itemsByOrder = {};
        if (orders.length) {
            const { rows: allItems } = await db.query(
                `SELECT oi.order_id, oi.product_id, p.title, oi.price_at_purchase AS price, oi.quantity
                 FROM order_items oi JOIN products p ON p.id = oi.product_id
                 WHERE oi.order_id = ANY($1::int[]) ORDER BY oi.product_id`, [orders.map(o => o.id)]);
            for (const item of allItems) {
                (itemsByOrder[item.order_id] ||= []).push({
                    product_id: Number(item.product_id),
                    title: item.title,
                    price: Number(item.price),
                    quantity: Number(item.quantity)
                });
            }
        }

        return res.json({
            success: true,
            orders: orders.map(o => ({
                id: o.id,
                total: Number(o.total),
                status: STATUS_FROM_DB[o.status] || o.status,
                created_at: o.created_at,
                items: itemsByOrder[o.id] || []
            }))
        });
    } catch (error) {
        console.error('Orders Error:', error);
        return res.status(500).json({ success: false, message: 'Ошибка сервера: ' + error.message });
    }
});

module.exports = router;
