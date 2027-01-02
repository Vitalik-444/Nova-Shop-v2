const express = require('express');
const { withTransaction } = require('../db');
const {
    db, PRODUCT_SELECT, mapProductRow, ensureCategory, attributesFromBody, FK_VIOLATION
} = require('../lib/mapping');
const { getCategoryTitle } = require('../lib/productTranslations');
const router = express.Router();

const SELLER_GROUP_MAP = {
    'Apple Ukraine': 'Apple Ukraine',
    'Nike Ukraine Official': 'Nike Ukraine',
    'Samsung Electronics UA': 'Samsung Electronics',
    "L'Oréal Paris Ukraine": "L'Oréal Paris",
    'IKEA Ukraine': 'IKEA Ukraine',
    'Adidas Ukraine Official': 'Adidas Ukraine',
    'Тарас Мельник': 'Melnyk Leather Craft',
    'Владислав Іваненко': 'Ivanenko Tech Studio',
    'Марина Грищенко': 'Hryshchenko Wood & Home',
    'Ольга Данилюк': 'Danyliuk Ceramics',
    'Дмитро Шевчук': 'Shevchuk Outdoor & EDC',
    'Сергій Ткачук': 'Carpathian Bee & Herb',
};

const effectivePriceExpr = `ROUND(p.price * (1 - LEAST(GREATEST(COALESCE((p.attributes->>'discount_percentage')::numeric, 0), 0), 100) / 100.0), 2)`;

const SORT_WHITELIST = {
    default: 'p.id ASC',
    popular: 'COALESCE(rs.cnt, 0) DESC, p.id ASC',
    priceAsc: `${effectivePriceExpr} ASC, p.id ASC`,
    price_asc: `${effectivePriceExpr} ASC, p.id ASC`,
    priceDesc: `${effectivePriceExpr} DESC, p.id ASC`,
    price_desc: `${effectivePriceExpr} DESC, p.id ASC`,
    rating: 'rating_calc DESC, p.id ASC',
    title: 'LOWER(p.title) ASC, p.id ASC',
    newest: 'p.id DESC',
};

const handle = fn => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        console.error('Products Error:', error);
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

router.get('/', handle(async (req, res) => {
            const q = (req.query.q || req.query.search || '').trim();
            const category = (req.query.category || '').trim();
            const brand = (req.query.brand || '').trim();
            const sellerParam = (req.query.seller || '').trim();
            const sellerId = parseInt(req.query.sellerId, 10) || 0;
            const priceMin = req.query.priceMin !== undefined && req.query.priceMin !== '' ? parseFloat(req.query.priceMin) : null;
            const priceMax = req.query.priceMax !== undefined && req.query.priceMax !== '' ? parseFloat(req.query.priceMax) : null;
            const minRating = req.query.minRating !== undefined && req.query.minRating !== '' ? parseFloat(req.query.minRating) : null;
            const inStock = req.query.inStock === '1' || req.query.inStock === 'true';
            const discount = req.query.discount === '1' || req.query.discount === 'true';
            const sortKey = SORT_WHITELIST[req.query.sort] ? req.query.sort : 'default';
            const orderBySql = SORT_WHITELIST[sortKey];
            const includeFacets = req.query.includeFacets === '1' || req.query.includeFacets === 'true';

            const hasPagination = req.query.page !== undefined || req.query.pageSize !== undefined;
            const page = Math.max(1, parseInt(req.query.page, 10) || 1);
            const pageSize = hasPagination
                ? Math.max(1, Math.min(parseInt(req.query.pageSize, 10) || 12, 100))
                : Math.max(1, Math.min(parseInt(req.query.limit, 10) || 1000, 1000));
            const offset = (page - 1) * pageSize;

            const ratingExpr = `(COALESCE((p.attributes->>'rating')::numeric, 0) + COALESCE(rs.sum, 0)) / (1 + COALESCE(rs.cnt, 0))`;
            const params = [];
            const conditions = [];

            if (q) {
                params.push(`%${q}%`);
                const idx = params.length;
                conditions.push(`(
                    p.title ILIKE $${idx}
                    OR p.description ILIKE $${idx}
                    OR COALESCE(p.attributes->>'title_uk', '') ILIKE $${idx}
                    OR COALESCE(p.attributes->>'description_uk', '') ILIKE $${idx}
                    OR COALESCE(p.attributes->>'brand', '') ILIKE $${idx}
                    OR c.name ILIKE $${idx}
                    OR u.full_name ILIKE $${idx}
                )`);
            }
            if (category && category !== 'all') {
                params.push(category);
                conditions.push(`c.name = $${params.length}`);
            }
            if (brand) {
                params.push(brand);
                conditions.push(`p.attributes->>'brand' = $${params.length}`);
            }
            if (Number.isFinite(priceMin)) {
                params.push(priceMin);
                conditions.push(`${effectivePriceExpr} >= $${params.length}`);
            }
            if (Number.isFinite(priceMax)) {
                params.push(priceMax);
                conditions.push(`${effectivePriceExpr} <= $${params.length}`);
            }
            if (Number.isFinite(minRating) && minRating > 0) {
                params.push(minRating);
                conditions.push(`${ratingExpr} >= $${params.length}`);
            }
            if (sellerId > 0) {
                params.push(sellerId);
                conditions.push(`p.seller_id = $${params.length}`);
            } else if (sellerParam) {
                if (sellerParam === 'NovaShop') {
                    const mappedNames = Object.keys(SELLER_GROUP_MAP);
                    params.push(mappedNames);
                    conditions.push(`NOT (u.full_name = ANY($${params.length}::text[]))`);
                } else {
                    const matchingNames = Object.entries(SELLER_GROUP_MAP)
                        .filter(([, group]) => group === sellerParam)
                        .map(([name]) => name);
                    params.push(matchingNames.length ? matchingNames : [sellerParam]);
                    conditions.push(`u.full_name = ANY($${params.length}::text[])`);
                }
            }
            if (inStock) {
                conditions.push(`p.stock > 0`);
            }
            if (discount) {
                conditions.push(`COALESCE((p.attributes->>'discount_percentage')::numeric, 0) > 0`);
            }

            const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
            const filterParams = [...params];

            params.push(pageSize);
            const limitIdx = params.length;
            params.push(offset);
            const offsetIdx = params.length;

            const queryText = `
                SELECT p.id, p.title, p.description, p.price, p.stock, p.attributes,
                       c.name AS category, u.full_name AS seller,
                       COALESCE(rs.cnt, 0) AS review_count, COALESCE(rs.sum, 0) AS rating_sum,
                       ${ratingExpr} AS rating_calc
                FROM products p
                JOIN categories c ON c.id = p.category_id
                JOIN users u ON u.id = p.seller_id
                LEFT JOIN (
                    SELECT product_id, COUNT(*) AS cnt, SUM(rating) AS sum
                    FROM product_reviews GROUP BY product_id
                ) rs ON rs.product_id = p.id
                ${whereSql}
                ORDER BY ${orderBySql}
                LIMIT $${limitIdx} OFFSET $${offsetIdx}`;

            const [{ rows }, { rows: countRows }] = await Promise.all([
                db.query(queryText, params),
                db.query(`
                    SELECT COUNT(*)::int AS total
                    FROM products p
                    JOIN categories c ON c.id = p.category_id
                    JOIN users u ON u.id = p.seller_id
                    LEFT JOIN (
                        SELECT product_id, COUNT(*) AS cnt, SUM(rating) AS sum
                        FROM product_reviews GROUP BY product_id
                    ) rs ON rs.product_id = p.id
                    ${whereSql}
                `, filterParams)
            ]);
            const total = Number(countRows[0]?.total || 0);
            const totalPages = Math.max(1, Math.ceil(total / pageSize));

            let facets;
            if (includeFacets) {
                const facetParams = [];
                let facetWhere = '';
                if (q) {
                    facetParams.push(`%${q}%`);
                    facetWhere = `WHERE (
                        p.title ILIKE $1
                        OR p.description ILIKE $1
                        OR COALESCE(p.attributes->>'title_uk', '') ILIKE $1
                        OR COALESCE(p.attributes->>'description_uk', '') ILIKE $1
                        OR COALESCE(p.attributes->>'brand', '') ILIKE $1
                        OR c.name ILIKE $1
                        OR u.full_name ILIKE $1
                    )`;
                }
                const { rows: facetRows } = await db.query(`
                    SELECT c.name AS category, u.full_name AS seller, COUNT(*)::int AS cnt
                    FROM products p
                    JOIN categories c ON c.id = p.category_id
                    JOIN users u ON u.id = p.seller_id
                    ${facetWhere}
                    GROUP BY c.name, u.full_name
                `, facetParams);

                const categoryCounts = {};
                const sellerSet = new Set();
                let allCount = 0;
                for (const r of facetRows) {
                    const cnt = Number(r.cnt);
                    allCount += cnt;
                    categoryCounts[r.category] = (categoryCounts[r.category] || 0) + cnt;
                    sellerSet.add(SELLER_GROUP_MAP[r.seller] || 'NovaShop');
                }
                const sellers = [...sellerSet].sort((a, b) => {
                    if (a === 'NovaShop') return -1;
                    if (b === 'NovaShop') return 1;
                    return a.localeCompare(b);
                });
                facets = { allCount, categoryCounts, sellers };
            }

            return res.json({
                success: true,
                products: rows.map(mapProductRow),
                total,
                page,
                pageSize,
                totalPages,
                ...(facets ? { facets } : {})
            });
}));

router.get('/categories', handle(async (req, res) => {
            // у таблиці categories name зберігає slug (напр. "mens-shirts"); показуємо лише ті, де є товари
            const { rows } = await db.query(
                `SELECT DISTINCT c.name FROM categories c JOIN products p ON p.category_id = c.id ORDER BY c.name ASC`);
            const categories = rows.map(row => {
                const slug = row.name;
                const nameEn = getCategoryTitle(slug, 'en');
                const nameUk = getCategoryTitle(slug, 'uk');
                return { slug, name: nameEn, nameEn, nameUk };
            });
            return res.json({ success: true, categories });
}));

router.get('/my', handle(async (req, res) => {
            if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Необхідно авторизуватися' });
            const { rows: users } = await db.query('SELECT full_name FROM users WHERE id = $1 LIMIT 1', [req.session.user_id]);
            if (!users.length) return res.status(401).json({ success: false, message: 'Користувача не знайдено' });

            const { rows } = await db.query(`${PRODUCT_SELECT} WHERE p.seller_id = $1 ORDER BY p.id DESC`, [req.session.user_id]);
            return res.json({ success: true, seller: users[0].full_name, products: rows.map(mapProductRow) });
}));

router.get('/:id', handle(async (req, res) => {
            const id = parseInt(req.params.id, 10) || 0;
            const { rows } = await db.query(`${PRODUCT_SELECT} WHERE p.id = $1`, [id]);
            if (!rows.length) return res.status(404).json({ success: false, message: 'Товар не найден' });
            return res.json({ success: true, product: mapProductRow(rows[0]) });
}));

router.post('/', handle(async (req, res) => {
            const body = req.body || {};
            if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Необхідно авторизуватися для додавання товару' });

            const { rows: users } = await db.query('SELECT id, full_name, role FROM users WHERE id = $1 LIMIT 1', [req.session.user_id]);
            const user = users[0];
            if (!user) return res.status(401).json({ success: false, message: 'Користувача не знайдено' });

            const title = (body.title || '').trim();
            const category = (body.category || '').trim();
            const price = parseFloat(body.price) || 0;
            const parsedStock = parseInt(body.stock, 10);
            const stock = Number.isNaN(parsedStock) ? 1 : Math.max(0, parsedStock);
            const description = (body.description || '').trim();

            if (!title || !category || price <= 0) return res.status(422).json({ success: false, message: 'Вкажіть назву, категорію та дійсну ціну' });

            const attrs = attributesFromBody(body);
            if (!attrs.thumbnail) attrs.thumbnail = 'images/banner.png';
            const initialDiscount = attrs.discount_percentage || 0;
            delete attrs.discount_percentage;
            attrs.rating = 0;
            attrs.images = [];

            const id = await withTransaction(async client => {
                const categoryId = await ensureCategory(client, category);
                const ins = await client.query(
                    `INSERT INTO products (seller_id, category_id, title, description, price, stock, attributes)
                     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
                    [user.id, categoryId, title, description, price, stock, attrs]);
                const newId = ins.rows[0].id;
                await client.query(`UPDATE products SET attributes = attributes || $2::jsonb WHERE id = $1`, [newId, { sku: `SKU-${newId}` }]);
                // той, хто виставляє товар, стає продавцем
                if (user.role === 'buyer') await client.query(`UPDATE users SET role = 'seller' WHERE id = $1`, [user.id]);
                // Встановлення знижки строго через функцію з перевіркою та аудитом
                if (initialDiscount > 0) {
                    await client.query('SELECT update_product_discount($1, $2, $3, $4)', [newId, initialDiscount, user.id, user.role === 'admin']);
                }
                return newId;
            });

            return res.json({ success: true, id, seller: user.full_name, message: 'Товар успішно додано до каталогу' });
}));

router.delete('/:id', handle(async (req, res) => {
            if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Необхідно авторизуватися' });
            const { rows: users } = await db.query('SELECT id, role FROM users WHERE id = $1 LIMIT 1', [req.session.user_id]);
            const user = users[0];
            if (!user) return res.status(401).json({ success: false, message: 'Користувача не знайдено' });

            const id = parseInt(req.params.id, 10) || 0;
            if (!id) return res.status(422).json({ success: false, message: 'Некоректний ID товару' });

            let result;
            try {
                result = user.role === 'admin'
                    ? await db.query('DELETE FROM products WHERE id = $1', [id])
                    : await db.query('DELETE FROM products WHERE id = $1 AND seller_id = $2', [id, user.id]);
            } catch (e) {
                // order_items.product_id → ON DELETE RESTRICT: товар із історії замовлень видаляти не можна
                if (e.code === FK_VIOLATION) {
                    return res.status(409).json({ success: false, message: 'Товар є в оформлених замовленнях, тому його не можна видалити' });
                }
                throw e;
            }

            if (result.rowCount === 0) return res.status(403).json({ success: false, message: 'Товар не знайдено або у вас немає прав на його видалення' });
            return res.json({ success: true, message: 'Товар успішно видалено' });
}));

router.patch('/:id/discount', handle(async (req, res) => {
            const body = req.body || {};
            if (!req.session.user_id) return res.status(401).json({ success: false, message: 'Необхідно авторизуватися' });
            const { rows: users } = await db.query('SELECT id, role, full_name FROM users WHERE id = $1 LIMIT 1', [req.session.user_id]);
            const user = users[0];
            if (!user) return res.status(401).json({ success: false, message: 'Користувача не знайдено' });

            const productId = parseInt(req.params.id || body.productId || body.id, 10) || 0;
            const discountRaw = body.discount !== undefined ? body.discount : body.discountPercentage;
            const discount = parseFloat(discountRaw);

            if (!productId || isNaN(discount) || discount < 0 || discount > 100) {
                return res.status(422).json({ success: false, message: 'Некоректний ID товару або розмір знижки (має бути від 0 до 100)' });
            }

            const isAdmin = user.role === 'admin';
            try {
                const { rows } = await db.query(
                    'SELECT update_product_discount($1, $2, $3, $4) AS new_discount',
                    [productId, discount, user.id, isAdmin]
                );
                return res.json({
                    success: true,
                    productId,
                    discount: parseFloat(rows[0].new_discount),
                    message: 'Знижку успішно оновлено'
                });
            } catch (e) {
                if (e.code === '42501' || e.code === 'insufficient_privilege') {
                    return res.status(403).json({ success: false, message: e.message });
                }
                if (e.code === '23514' || e.code === 'check_violation') {
                    return res.status(422).json({ success: false, message: e.message });
                }
                if (e.code === 'P0002' || e.code === 'no_data_found') {
                    return res.status(404).json({ success: false, message: e.message });
                }
                throw e;
            }
}));

module.exports = router;
