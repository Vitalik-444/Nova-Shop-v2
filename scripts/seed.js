// Заполняет базу данными из db/seed/data.sql (после npm run db:migrate).
//   npm run db:seed               # таблицы должны быть пустыми
//   npm run db:seed -- --truncate # сначала очистить таблицы данных
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config();

const FILE = path.join(__dirname, '..', 'db', 'seed', 'data.sql');
const DATA_TABLES = ['user_viewed_products', 'order_items', 'orders', 'product_reviews', 'user_cart', 'user_favorites', 'products', 'categories', 'users'];
const SERIAL = ['users', 'categories', 'products', 'orders', 'product_reviews'];
const SQL_DIR = path.join(__dirname, '..', 'db', 'sql');

function getSeedRows(table) {
    const sql = fs.readFileSync(FILE, 'utf8');
    const pattern = new RegExp(`INSERT INTO ${table} SELECT \\* FROM jsonb_populate_recordset\\(NULL::${table}, \\$seed\\$([\\s\\S]*?)\\$seed\\$::jsonb\\);`);
    const match = sql.match(pattern);
    if (!match) throw new Error(`Не знайдено дані таблиці ${table} у seed-файлі`);
    return JSON.parse(match[1]);
}

async function restoreCatalog(client) {
    const categories = getSeedRows('categories');
    await client.query(
        'INSERT INTO categories SELECT * FROM jsonb_populate_recordset(NULL::categories, $1::jsonb) ON CONFLICT DO NOTHING',
        [JSON.stringify(categories)]
    );

    const sellerRows = (await client.query('SELECT id FROM users ORDER BY CASE WHEN role = \'seller\' THEN 0 ELSE 1 END, id')).rows;
    const existingSellers = new Set(sellerRows.map(row => Number(row.id)));
    const fallbackSellerId = Number(sellerRows[0]?.id);
    if (!Number.isFinite(fallbackSellerId)) {
        throw new Error('Немає жодного користувача для прив’язки товарів. Каталог не відновлено.');
    }

    const products = getSeedRows('products');
    let remappedSellers = 0;
    for (const product of products) {
        if (!existingSellers.has(Number(product.seller_id))) {
            product.seller_id = fallbackSellerId;
            remappedSellers++;
        }
    }
    await client.query(
        'INSERT INTO products SELECT * FROM jsonb_populate_recordset(NULL::products, $1::jsonb) ON CONFLICT DO NOTHING',
        [JSON.stringify(products)]
    );

    // These migrations contain the later catalog rows. Apply only their product
    // INSERTs; their user/order/review changes are unrelated to catalog repair.
    for (const version of ['021_community_users_and_products.sql', '022_product_catalog_expansion.sql', '023_brand_sellers_and_extra_products.sql']) {
        const migration = fs.readFileSync(path.join(SQL_DIR, version), 'utf8');
        const statements = migration.match(/INSERT INTO products\s*\([\s\S]*?ON CONFLICT \(id\) DO UPDATE SET[^;]*;/gi) || [];
        for (let statement of statements) {
            const values = statement.match(/VALUES\s*\((\d+)\s*,\s*(\d+)/i);
            if (values && !existingSellers.has(Number(values[2]))) {
                statement = statement.replace(/(VALUES\s*\(\s*\d+\s*,\s*)\d+/i, (_match, prefix) => `${prefix}${fallbackSellerId}`);
                remappedSellers++;
            }
            await client.query(statement);
        }
    }
    return { remappedSellers };
}

(async () => {
    if (!fs.existsSync(FILE)) throw new Error(`Нет файла ${path.relative(process.cwd(), FILE)}. Создайте его: npm run db:export-seed`);
    const isProd = process.env.NODE_ENV === 'production';
    const connectionString = process.env.DATABASE_MIGRATOR_URL || process.env.DATABASE_URL || (isProd ? '' : 'postgres://postgres:postgres@localhost:5433/myproject');
    if (!connectionString) {
        throw new Error('DATABASE_MIGRATOR_URL or DATABASE_URL must be set in production');
    }
    const ssl = (connectionString && !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1'))
        ? { rejectUnauthorized: false }
        : false;
    let client = null;
    for (let attempt = 1; attempt <= 15; attempt++) {
        const attemptClient = new Client({ connectionString, ssl });
        try {
            await attemptClient.connect();
            client = attemptClient;
            break;
        } catch (err) {
            await attemptClient.end().catch(() => {});
            console.log(`[Seed] Очікування бази даних (спроба ${attempt}/15): ${err.message}`);
            await new Promise(r => setTimeout(r, 3000));
        }
    }
    if (!client) throw new Error("Не вдалося підключитися до бази даних після 15 спроб");

    const isAuto = process.argv.includes('--auto');
    const isTruncate = process.argv.includes('--truncate');

    if (isAuto) {
        // Never infer that a live database is disposable from a product ID marker.
        const check = await client.query(`
            SELECT EXISTS (
                SELECT 1 FROM users
                UNION ALL SELECT 1 FROM categories
                UNION ALL SELECT 1 FROM products
                UNION ALL SELECT 1 FROM orders
                UNION ALL SELECT 1 FROM product_reviews
                LIMIT 1
            ) AS has_data
        `);
        if (check.rows[0].has_data) {
            const catalog = await client.query('SELECT count(*)::int AS products FROM products');
            if (catalog.rows[0].products > 0) {
                console.log('[Seed] Каталог уже є. Автоматичне завантаження пропущено.');
                await client.end();
                return;
            }

            await client.query('BEGIN');
            try {
                const { remappedSellers } = await restoreCatalog(client);
                await client.query("SELECT setval(pg_get_serial_sequence('categories','id'), COALESCE((SELECT max(id) FROM categories), 1), true)");
                await client.query("SELECT setval(pg_get_serial_sequence('products','id'), COALESCE((SELECT max(id) FROM products), 1), true)");
                await client.query('COMMIT');
                console.log(`[Seed] Каталог відновлено; інші дані збережено. Переприв’язано продавців: ${remappedSellers}.`);
            } catch (error) {
                await client.query('ROLLBACK').catch(() => {});
                await client.end();
                throw error;
            }
            await client.end();
            return;
        }
    }

    try {
        await client.query('BEGIN');
        if (isTruncate || isAuto) {
            await client.query(`TRUNCATE ${DATA_TABLES.join(', ')} RESTART IDENTITY CASCADE`);
        } else {
            for (const t of ['users', 'products', 'orders']) {
                const n = (await client.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n;
                if (n) throw new Error(`Таблица ${t} не пуста (${n} строк). Запустите с --truncate.`);
            }
        }
        try {
            await client.query('ALTER TABLE orders DISABLE TRIGGER orders_audit_trg');
        } catch {}
        await client.query(fs.readFileSync(FILE, 'utf8'));
        try {
            await client.query('ALTER TABLE orders ENABLE TRIGGER orders_audit_trg');
        } catch {}
        for (const t of SERIAL) {
            await client.query(`SELECT setval(pg_get_serial_sequence('${t}','id'), COALESCE((SELECT max(id) FROM ${t}), 1), (SELECT max(id) FROM ${t}) IS NOT NULL)`);
        }
        await client.query('COMMIT');
        const counts = {};
        for (const t of DATA_TABLES) counts[t] = (await client.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n;
        console.log('Успішно завантажено оригінальні дані NovaShop:', counts);
    } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('Завантаження відмінено:', e.message);
        process.exitCode = 1;
    } finally { await client.end(); }
})().catch(e => { console.error(e.message); process.exit(1); });
