const express = require('express');
const { db } = require('../lib/mapping');
const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res) => {
    const body = req.body || {};

    try {
        const fullName = String(body.fullName || body.full_name || '').trim();
        const email = String(body.email || '').trim();
        const comment = String(body.comment || '').trim();

        if (!fullName || fullName.length > 150) {
            return res.status(422).json({ success: false, message: 'Вкажіть коректне ПІБ (до 150 символів)' });
        }
        if (!email || email.length > 200 || !EMAIL_RE.test(email)) {
            return res.status(422).json({ success: false, message: 'Вкажіть коректну електронну пошту' });
        }
        if (!comment || comment.length > 2000) {
            return res.status(422).json({ success: false, message: 'Вкажіть коментар (до 2000 символів)' });
        }

        const userId = req.session && req.session.user_id ? req.session.user_id : null;

        const { rows } = await db.query(
            `INSERT INTO feedback (user_id, full_name, email, comment)
             VALUES ($1, $2, $3, $4)
             RETURNING id, user_id, full_name, email, comment, created_at`,
            [userId, fullName, email, comment]
        );

        const row = rows[0];
        return res.status(201).json({
            success: true,
            feedback: {
                id: Number(row.id),
                userId: row.user_id === null ? null : Number(row.user_id),
                fullName: row.full_name,
                email: row.email,
                comment: row.comment,
                createdAt: row.created_at
            }
        });
    } catch (error) {
        console.error('Feedback Error:', error);
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
});

module.exports = router;
