const express = require('express');
const { withTransaction } = require('../db');
const {
    db, STATUS_TO_DB, STATUS_FROM_DB, roleToApi, ensureCategory, ensureSeller, attributesFromBody, escapeHtml, FK_VIOLATION
} = require('../lib/mapping');
const { sendMail } = require('../mailer');
const router = express.Router();

async function requireAdmin(req, res, next) {
    if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Необходимо авторизоваться' });
    const { rows } = await db.query('SELECT role FROM users WHERE id = $1 LIMIT 1', [req.session.user_id]);
    if (!rows.length || rows[0].role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Доступ только для администратора' });
    }
    next();
}

router.use(requireAdmin);

const handle = fn => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        console.error('Admin Error:', error);
        return res.status(500).json({ success: false, message: 'Ошибка сервера: ' + error.message });
    }
};

router.get('/orders', handle(async (req, res) => {
            const { rows } = await db.query(
                `SELECT o.id, o.status, o.created_at, o.customer_data,
                        COALESCE(ot.total_amount, 0) AS total,
                        u.full_name AS user_name, u.email AS user_email
                 FROM orders o
                 LEFT JOIN order_totals ot ON ot.order_id = o.id
                 LEFT JOIN users u ON u.id = o.buyer_id
                 ORDER BY o.created_at DESC, o.id DESC`);

            const orders = rows.map(o => ({
                id: Number(o.id),
                total: Number(o.total),
                status: STATUS_FROM_DB[o.status] || o.status,
                created_at: o.created_at,
                customer_data: o.customer_data ? JSON.stringify(o.customer_data) : null, // фронтенд очікує JSON-рядок
                user_name: o.user_name || 'Видалений користувач',
                user_email: o.user_email || ''
            }));
            return res.json({ success: true, orders });
}));

router.patch('/orders/:id/status', handle(async (req, res) => {
            const body = req.body || {};
            const orderId = parseInt(req.params.id || body.id, 10) || 0;
            const status = STATUS_TO_DB[(body.status || '').trim()];

            if (!orderId || !status) return res.status(422).json({ success: false, message: 'Некорректные данные' });

            try {
                const { rowCount } = await db.query('UPDATE orders SET status = $1 WHERE id = $2', [status, orderId]);
                if (!rowCount) return res.status(404).json({ success: false, message: 'Замовлення не знайдено' });
            } catch (err) {
                if (err.code === '23514') {
                    return res.status(422).json({ success: false, message: err.message });
                }
                throw err;
            }

            // Сповіщаємо покупця електронною поштою про зміну статусу
            try {
                const { rows: orderRows } = await db.query(
                    `SELECT o.id, o.customer_data, u.email, u.full_name, u.settings
                     FROM orders o
                     LEFT JOIN users u ON u.id = o.buyer_id
                     WHERE o.id = $1`, [orderId]
                );
                if (orderRows.length) {
                    const ord = orderRows[0];
                    const cust = ord.customer_data || {};
                    const email = cust.email || ord.email;
                    const name = cust.name ? `${cust.name} ${cust.surname || ''}`.trim() : (ord.full_name || 'Покупець');
                    const lang = (cust.language || (ord.settings && ord.settings.language)) === 'en' ? 'en' : 'uk';

                    if (email) {
                        const statusTitles = {
                            uk: { pending: 'Нове', paid: 'В обробці', shipped: 'Відправлено', delivered: 'Доставлено', cancelled: 'Скасовано' },
                            en: { pending: 'New', paid: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' }
                        };
                        const statusName = (statusTitles[lang] && statusTitles[lang][status]) || status;
                        const safeName = escapeHtml(name);
                        const safeStatusName = escapeHtml(statusName);
                        const subject = lang === 'en'
                            ? `NovaShop: Order #${orderId} status changed to "${statusName}"`
                            : `NovaShop: Статус замовлення №${orderId} змінено на «${statusName}»`;
                        const html = `
                            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e0e0e0;border-radius:12px;background:#ffffff;">
                                <h2 style="color:#00A046;margin-top:0;">NovaShop</h2>
                                <p style="font-size:15px;color:#333;">${lang === 'en' ? 'Hello' : 'Вітаємо'}, <b>${safeName}</b>!</p>
                                <p style="font-size:15px;color:#333;">${lang === 'en' ? `The status of your order <strong>#${orderId}</strong> has been updated:` : `Статус вашого замовлення <strong>№${orderId}</strong> було змінено:`} <strong style="color:#00A046;font-size:16px;">${safeStatusName}</strong>.</p>
                                <hr style="border:none;border-top:1px solid #eee;margin:20px 0;" />
                                <p style="font-size:12px;color:#888;">NovaShop Online Store</p>
                            </div>
                        `;
                        sendMail(email, name, subject, html).catch(err => console.error(`Order #${orderId} status notification failed:`, err.message));
                    }
                }
            } catch (notifyErr) {
                console.error(`Order status notification error:`, notifyErr.message);
            }

            return res.json({ success: true });
}));

const saveProduct = handle(async (req, res) => {
            const body = req.body || {};
            const id = parseInt(req.params.id || body.id, 10) || 0;
            const title = (body.title || '').trim();
            const category = (body.category || '').trim();
            const price = parseFloat(body.price) || 0;
            const stock = Math.max(0, parseInt(body.stock, 10) || 0);
            const description = (body.description || '').trim();
            const seller = (body.seller || '').trim() || 'NovaShop';

            if (!title || !category || price <= 0) {
                return res.status(422).json({ success: false, message: 'Заполните название, категорию и цену' });
            }

            const attrs = attributesFromBody(body);
            const targetDiscount = attrs.discount_percentage;
            delete attrs.discount_percentage; // щоб не перезаписувати jsonb напряму

            const savedId = await withTransaction(async client => {
                const categoryId = await ensureCategory(client, category);
                const sellerId = await ensureSeller(client, seller);

                let currentId = id;
                if (id > 0) {
                    // `||` зливає ключі: решта атрибутів (images, sku, гарантія…) лишається
                    const upd = await client.query(
                        `UPDATE products SET title = $2, category_id = $3, price = $4, stock = $5,
                                description = $6, seller_id = $7, attributes = attributes || $8::jsonb
                         WHERE id = $1`,
                        [id, title, categoryId, price, stock, description, sellerId, attrs]);
                    if (!upd.rowCount) return null;
                } else {
                    attrs.rating = 0;
                    attrs.images = [];
                    const ins = await client.query(
                        `INSERT INTO products (seller_id, category_id, title, description, price, stock, attributes)
                         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
                        [sellerId, categoryId, title, description, price, stock, attrs]);
                    currentId = ins.rows[0].id;
                }

                // Оновлення знижки суворо через функцію update_product_discount з валідацією та аудитом
                if (targetDiscount !== undefined) {
                    await client.query(
                        'SELECT update_product_discount($1, $2, $3, true)',
                        [currentId, targetDiscount, req.session.user_id]
                    );
                }

                return currentId;
            });

            if (!savedId) return res.status(404).json({ success: false, message: 'Товар не найден' });
            return res.json({ success: true, id: savedId });
});

router.post('/products', saveProduct);
router.put('/products/:id', saveProduct);

router.delete('/products/:id', handle(async (req, res) => {
            const id = parseInt(req.params.id, 10) || 0;
            if (!id) return res.status(422).json({ success: false, message: 'Некорректный id' });
            try {
                await db.query('DELETE FROM products WHERE id = $1', [id]);
            } catch (e) {
                // order_items.product_id → ON DELETE RESTRICT
                if (e.code === FK_VIOLATION || e.code === '23001') {
                    return res.status(409).json({ success: false, message: 'Товар есть в оформленных заказах — удалить нельзя' });
                }
                throw e;
            }
            return res.json({ success: true });
}));

router.get('/statistics', handle(async (req, res) => {
            // 1. Загальний огляд (KPI)
            let overview = {
                totalRevenue: 0,
                totalOrders: 0,
                deliveredOrders: 0,
                shippedOrders: 0,
                paidOrders: 0,
                pendingOrders: 0,
                cancelledOrders: 0,
                averageOrderValue: 0,
                totalUsers: 0,
                newUsers30d: 0,
                totalProducts: 0,
                lowStockCount: 0
            };
            try {
                const { rows: ovRows } = await db.query('SELECT * FROM admin_stats_overview LIMIT 1');
                if (ovRows.length) {
                    const r = ovRows[0];
                    overview = {
                        totalRevenue: Number(r.total_revenue || 0),
                        totalOrders: Number(r.total_orders || 0),
                        deliveredOrders: Number(r.delivered_orders || 0),
                        shippedOrders: Number(r.shipped_orders || 0),
                        paidOrders: Number(r.paid_orders || 0),
                        pendingOrders: Number(r.pending_orders || 0),
                        cancelledOrders: Number(r.cancelled_orders || 0),
                        averageOrderValue: Number(r.average_order_value || 0),
                        totalUsers: Number(r.total_users || 0),
                        newUsers30d: Number(r.new_users_30d || 0),
                        totalProducts: Number(r.total_products || 0),
                        lowStockCount: Number(r.low_stock_count || 0)
                    };
                }
            } catch {
                // Прямий розрахунок, якщо представлення ще не застосовано
                const { rows: revRows } = await db.query(`
                    SELECT 
                        COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity * oi.price_at_purchase ELSE 0 END), 0) AS total_revenue,
                        COUNT(DISTINCT o.id) AS total_orders,
                        COUNT(DISTINCT CASE WHEN o.status = 'delivered' THEN o.id END) AS delivered_orders,
                        COUNT(DISTINCT CASE WHEN o.status = 'shipped' THEN o.id END) AS shipped_orders,
                        COUNT(DISTINCT CASE WHEN o.status = 'paid' THEN o.id END) AS paid_orders,
                        COUNT(DISTINCT CASE WHEN o.status = 'pending' THEN o.id END) AS pending_orders,
                        COUNT(DISTINCT CASE WHEN o.status = 'cancelled' THEN o.id END) AS cancelled_orders
                    FROM orders o
                    LEFT JOIN order_items oi ON oi.order_id = o.id
                `);
                const r = revRows[0] || {};
                const { rows: uRows } = await db.query(`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE created_at >= now() - INTERVAL '30 days') AS new_30d FROM users`);
                const { rows: pRows } = await db.query(`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE stock <= 5) AS low_stock FROM products`);
                const validOrders = Number(r.total_orders || 0) - Number(r.cancelled_orders || 0);
                const totRev = Number(r.total_revenue || 0);
                overview = {
                    totalRevenue: totRev,
                    totalOrders: Number(r.total_orders || 0),
                    deliveredOrders: Number(r.delivered_orders || 0),
                    shippedOrders: Number(r.shipped_orders || 0),
                    paidOrders: Number(r.paid_orders || 0),
                    pendingOrders: Number(r.pending_orders || 0),
                    cancelledOrders: Number(r.cancelled_orders || 0),
                    averageOrderValue: validOrders > 0 ? Number((totRev / validOrders).toFixed(2)) : 0,
                    totalUsers: Number(uRows[0]?.total || 0),
                    newUsers30d: Number(uRows[0]?.new_30d || 0),
                    totalProducts: Number(pRows[0]?.total || 0),
                    lowStockCount: Number(pRows[0]?.low_stock || 0)
                };
            }

            // 2. Продажі по днях за останні 30 днів
            const { rows: dailyRows } = await db.query(`
                SELECT 
                    to_char(date_trunc('day', o.created_at), 'YYYY-MM-DD') AS day,
                    to_char(date_trunc('day', o.created_at), 'DD.MM') AS short_day,
                    COUNT(DISTINCT o.id)::int AS orders_count,
                    COALESCE(SUM(oi.quantity * oi.price_at_purchase), 0)::numeric(12,2) AS revenue
                FROM orders o
                JOIN order_items oi ON oi.order_id = o.id
                WHERE o.status <> 'cancelled' AND o.created_at >= now() - INTERVAL '30 days'
                GROUP BY date_trunc('day', o.created_at)
                ORDER BY day ASC
            `);
            const dailySales = dailyRows.map(d => ({
                day: d.day,
                shortDay: d.short_day,
                ordersCount: Number(d.orders_count),
                revenue: Number(d.revenue)
            }));

            // 3. Топ-5 продаваних товарів
            const { rows: topRows } = await db.query(`
                SELECT 
                    p.id, p.title, p.price, p.stock,
                    c.name AS category,
                    COALESCE(p.attributes->>'thumbnail', '') AS thumbnail,
                    COALESCE((p.attributes->>'rating')::numeric, 0) AS rating,
                    SUM(oi.quantity)::int AS units_sold,
                    SUM(oi.quantity * oi.price_at_purchase)::numeric(12,2) AS revenue
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
                JOIN products p ON p.id = oi.product_id
                LEFT JOIN categories c ON c.id = p.category_id
                GROUP BY p.id, p.title, p.price, p.stock, c.name, p.attributes
                ORDER BY revenue DESC, units_sold DESC
                LIMIT 5
            `);
            const topProducts = topRows.map(p => ({
                id: Number(p.id),
                title: p.title,
                price: Number(p.price),
                stock: Number(p.stock),
                category: p.category,
                thumbnail: p.thumbnail,
                rating: Number(p.rating),
                unitsSold: Number(p.units_sold),
                revenue: Number(p.revenue)
            }));

            // 4. Продажі за категоріями (з представлення admin_stats_category_sales)
            const { rows: catRows } = await db.query(`
                SELECT
                    category_slug AS category,
                    orders_count,
                    units_sold,
                    revenue
                FROM admin_stats_category_sales
                WHERE orders_count > 0
                ORDER BY revenue DESC
            `);
            const totalCatRevenue = catRows.reduce((acc, c) => acc + Number(c.revenue), 0) || 1;
            const categorySales = catRows.map(c => ({
                category: c.category,
                ordersCount: Number(c.orders_count),
                unitsSold: Number(c.units_sold),
                revenue: Number(c.revenue),
                percentage: Math.round((Number(c.revenue) / totalCatRevenue) * 100)
            }));

            // 5. Товари з критично низьким залишком (<= 5)
            const { rows: lowRows } = await db.query(`
                SELECT 
                    p.id, p.title, p.price, p.stock,
                    c.name AS category,
                    COALESCE(p.attributes->>'thumbnail', '') AS thumbnail
                FROM products p
                LEFT JOIN categories c ON c.id = p.category_id
                WHERE p.stock <= 5
                ORDER BY p.stock ASC
                LIMIT 6
            `);
            const lowStockProducts = lowRows.map(p => ({
                id: Number(p.id),
                title: p.title,
                price: Number(p.price),
                stock: Number(p.stock),
                category: p.category,
                thumbnail: p.thumbnail
            }));

            // 6. Останні замовлення для швидкого перегляду (з представлення order_totals)
            const { rows: recentRows } = await db.query(`
                SELECT order_id AS id, status, created_at,
                       COALESCE(buyer, 'Видалений користувач') AS buyer_name,
                       total_amount AS total
                FROM order_totals
                ORDER BY created_at DESC, order_id DESC
                LIMIT 5
            `);
            const recentOrders = recentRows.map(o => ({
                id: Number(o.id),
                buyerName: o.buyer_name,
                status: STATUS_FROM_DB[o.status] || o.status,
                total: Number(o.total),
                createdAt: o.created_at
            }));

            // 7. Рейтинг продавців у категоріях (CTE + віконні функції DENSE_RANK та SUM OVER)
            const { rows: sellerRankRows } = await db.query(`
                WITH seller_cat AS (
                    SELECT
                        c.name AS category,
                        u.id AS seller_id,
                        u.full_name AS seller_name,
                        COUNT(DISTINCT o.id)::int AS orders_count,
                        SUM(oi.quantity)::int AS units_sold,
                        SUM(oi.quantity * oi.price_at_purchase)::numeric(12,2) AS revenue
                    FROM order_items oi
                    JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
                    JOIN products p ON p.id = oi.product_id
                    JOIN categories c ON c.id = p.category_id
                    JOIN users u ON u.id = p.seller_id
                    GROUP BY c.name, u.id, u.full_name
                ),
                ranked AS (
                    SELECT
                        category,
                        seller_id,
                        seller_name,
                        orders_count,
                        units_sold,
                        revenue,
                        DENSE_RANK() OVER (PARTITION BY category ORDER BY revenue DESC, units_sold DESC)::int AS category_rank,
                        ROUND((revenue / NULLIF(SUM(revenue) OVER (PARTITION BY category), 0)) * 100, 1) AS category_share_pct
                    FROM seller_cat
                )
                SELECT *
                FROM ranked
                WHERE category_rank <= 2
                ORDER BY revenue DESC, category ASC, category_rank ASC
                LIMIT 12
            `);
            const sellerCategoryRanking = sellerRankRows.map(r => ({
                category: r.category,
                sellerId: Number(r.seller_id),
                sellerName: r.seller_name,
                ordersCount: Number(r.orders_count),
                unitsSold: Number(r.units_sold),
                revenue: Number(r.revenue),
                categoryRank: Number(r.category_rank),
                categorySharePct: Number(r.category_share_pct) || 0
            }));

            return res.json({
                success: true,
                stats: {
                    overview,
                    dailySales,
                    topProducts,
                    categorySales,
                    lowStockProducts,
                    recentOrders,
                    sellerCategoryRanking
                }
            });
}));

router.get('/users', handle(async (req, res) => {
            const { rows } = await db.query(`
                SELECT u.id, u.full_name, u.email, u.role, u.phone, u.city, u.created_at,
                       COUNT(ot.order_id) AS orders_count,
                       COALESCE(SUM(CASE WHEN ot.status <> 'cancelled' THEN ot.total_amount ELSE 0 END), 0) AS total_spent
                FROM users u
                LEFT JOIN order_totals ot ON ot.buyer_id = u.id
                GROUP BY u.id, u.full_name, u.email, u.role, u.phone, u.city, u.created_at
                ORDER BY u.created_at DESC, u.id DESC
            `);
            const users = rows.map(u => ({
                id: Number(u.id),
                name: u.full_name,
                email: u.email,
                role: roleToApi(u.role),
                phone: u.phone || '',
                city: u.city || '',
                orders_count: Number(u.orders_count || 0),
                total_spent: Number(u.total_spent || 0),
                created_at: u.created_at
            }));
            return res.json({ success: true, users });
}));

router.patch('/users/:id/role', handle(async (req, res) => {
            const body = req.body || {};
            const id = parseInt(req.params.id || body.id, 10) || 0;
            const role = (body.role || '').trim();

            if (!id || !['user', 'moderator', 'admin'].includes(role)) {
                return res.status(422).json({ success: false, message: 'Некорректные данные' });
            }
            if (id === req.session.user_id && role !== 'admin') {
                return res.status(422).json({ success: false, message: 'Нельзя снять права администратора с самого себя' });
            }

            if (role === 'admin' || role === 'moderator') {
                await db.query(`UPDATE users SET role = $1 WHERE id = $2`, [role, id]);
            } else {
                // зняття прав адміністратора/модератора: продавець, якщо в нього є товари, інакше покупець
                await db.query(
                    `UPDATE users SET role = CASE WHEN EXISTS (SELECT 1 FROM products WHERE seller_id = users.id)
                                                  THEN 'seller' ELSE 'buyer' END
                     WHERE id = $1 AND role IN ('admin', 'moderator')`, [id]);
            }
            return res.json({ success: true });
}));

router.delete('/users/:id', handle(async (req, res) => {
            const id = parseInt(req.params.id, 10) || 0;
            if (!id) return res.status(422).json({ success: false, message: 'Некорректный id' });

            if (id === req.session.user_id) {
                return res.status(422).json({ success: false, message: 'Нельзя удалить самого себя' });
            }

            try {
                const { rows } = await db.query(
                    'SELECT delete_user_account($1, $2) AS deleted',
                    [id, req.session.user_id]
                );
                if (!rows[0]?.deleted) {
                    return res.status(404).json({ success: false, message: 'Пользователь не найден' });
                }
            } catch (e) {
                if (e.code === FK_VIOLATION || e.code === '23001') {
                    return res.status(409).json({
                        success: false,
                        message: 'Нельзя удалить пользователя: за ним закреплены товары в каталоге'
                    });
                }
                if (e.code === '42501') {
                    return res.status(403).json({ success: false, message: e.message });
                }
                throw e;
            }

            return res.json({ success: true });
}));

router.get('/categories', handle(async (req, res) => {
            const { rows } = await db.query(`
                WITH RECURSIVE category_tree AS (
                    SELECT id, name, parent_id,
                           1 AS level,
                           name::text AS path
                    FROM categories
                    WHERE parent_id IS NULL
                    UNION ALL
                    SELECT c.id, c.name, c.parent_id,
                           ct.level + 1,
                           ct.path || ' / ' || c.name
                    FROM categories c
                    JOIN category_tree ct ON c.parent_id = ct.id
                    WHERE ct.level < 10
                )
                SELECT ct.id, ct.name, ct.parent_id, ct.level, ct.path,
                       COUNT(p.id)::int AS products_count
                FROM category_tree ct
                LEFT JOIN products p ON p.category_id = ct.id
                GROUP BY ct.id, ct.name, ct.parent_id, ct.level, ct.path
                ORDER BY ct.path
            `);
            return res.json({
                success: true,
                categories: rows.map(r => ({
                    id: Number(r.id),
                    name: r.name,
                    parentId: r.parent_id === null ? null : Number(r.parent_id),
                    level: Number(r.level),
                    path: r.path,
                    productsCount: Number(r.products_count)
                }))
            });
}));

const saveCategory = handle(async (req, res) => {
            const body = req.body || {};
            const id = parseInt(req.params.id || body.id, 10) || 0;
            const name = String(body.name || '').trim();
            const parentId = body.parentId !== undefined && body.parentId !== null && body.parentId !== ''
                ? parseInt(body.parentId, 10) || null
                : null;

            if (!name) return res.status(422).json({ success: false, message: 'Вкажіть назву категорії' });
            if (id && parentId === id) {
                return res.status(422).json({ success: false, message: 'Категорія не може бути батьківською для самої себе' });
            }

            if (parentId !== null) {
                const { rows: pRows } = await db.query('SELECT id FROM categories WHERE id = $1', [parentId]);
                if (!pRows.length) return res.status(404).json({ success: false, message: 'Батьківську категорію не знайдено' });
            }

            let savedId;
            if (id > 0) {
                const { rows } = await db.query(
                    'UPDATE categories SET name = $1, parent_id = $2 WHERE id = $3 RETURNING id',
                    [name, parentId, id]
                );
                savedId = rows[0]?.id;
                if (!savedId) return res.status(404).json({ success: false, message: 'Категорію не знайдено' });
            } else {
                const { rows } = await db.query(
                    'INSERT INTO categories (name, parent_id) VALUES ($1, $2) RETURNING id',
                    [name, parentId]
                );
                savedId = rows[0].id;
            }
            return res.json({ success: true, id: Number(savedId) });
});

router.post('/categories', saveCategory);
router.put('/categories/:id', saveCategory);

router.delete('/categories/:id', handle(async (req, res) => {
            const id = parseInt(req.params.id, 10) || 0;
            if (!id) return res.status(422).json({ success: false, message: 'Некорректный id' });

            try {
                const { rowCount } = await db.query('DELETE FROM categories WHERE id = $1', [id]);
                if (!rowCount) return res.status(404).json({ success: false, message: 'Категорію не знайдено' });
            } catch (e) {
                if (e.code === FK_VIOLATION || e.code === '23001') {
                    return res.status(409).json({
                        success: false,
                        message: 'Не можна видалити категорію: до неї прив’язані товари або підкатегорії'
                    });
                }
                throw e;
            }
            return res.json({ success: true });
}));

router.get('/feedback', handle(async (req, res) => {
            const { rows } = await db.query(
                `SELECT f.id, f.user_id, f.full_name, f.email, f.comment, f.created_at,
                        u.full_name AS account_name
                 FROM feedback f
                 LEFT JOIN users u ON u.id = f.user_id
                 ORDER BY f.created_at DESC, f.id DESC`
            );

            const feedback = rows.map(row => ({
                id: Number(row.id),
                userId: row.user_id === null ? null : Number(row.user_id),
                accountName: row.account_name || null,
                fullName: row.full_name,
                email: row.email,
                comment: row.comment,
                createdAt: row.created_at
            }));

            return res.json({ success: true, feedback });
}));

router.delete('/feedback/:id', handle(async (req, res) => {
            const id = parseInt(req.params.id, 10) || 0;
            if (!id) return res.status(422).json({ success: false, message: 'Некорректный id' });

            const { rowCount } = await db.query('DELETE FROM feedback WHERE id = $1', [id]);
            if (!rowCount) return res.status(404).json({ success: false, message: 'Відгук не знайдено' });

            return res.json({ success: true });
}));

module.exports = router;
