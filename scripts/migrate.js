// Застосовує db/sql/NNN_*.sql по порядку, по одному разу (стан — у schema_migrations,
// та сама таблиця, що вела C#-мігратор, тож уже накочені бази сумісні).
// Кожен файл — в окремій транзакції. Запуск: npm run db:migrate [-- --with-demo-data]
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config();

const SQL_DIR = path.join(__dirname, '..', 'db', 'sql');
const INIT_ROLE_SQL = path.join(__dirname, '..', 'db', 'docker', 'init', '01_app_user.sql');
const FILE_RE = /^(\d{3})_([a-z0-9_]+)\.sql$/;
// 002_seed.sql, 005_bulk.sql, 017_admin_statistics_and_users.sql, 032_new_users_and_products.sql
// і 033_orders_for_statistics.sql — навчальні/демо-дані (тестові користувачі, товари та замовлення).
// На робочому проєкті за замовчуванням пропускаються, щоб не спотворювати статистику.
const DEMO_DATA = new Set([2, 5, 17, 32, 33, 38]);

const isProd = process.env.NODE_ENV === 'production';
const url = process.env.DATABASE_MIGRATOR_URL || process.env.DATABASE_URL || (isProd ? '' : 'postgres://postgres:postgres@localhost:5433/myproject');
if (!url) {
    throw new Error('DATABASE_MIGRATOR_URL or DATABASE_URL must be set in production');
}
const withDemo = process.argv.includes('--with-demo-data');
const isCloudDb = url && !url.includes('localhost') && !url.includes('127.0.0.1');
const ssl = isCloudDb ? { rejectUnauthorized: false } : false;

async function ensureDatabase() {
    if (isCloudDb) return '';
    try {
        const target = new URL(url);
        const dbName = decodeURIComponent(target.pathname.slice(1));
        const admin = new URL(url); admin.pathname = '/postgres';
        const c = new Client({ connectionString: admin.toString(), ssl });
        await c.connect();
        try {
            const r = await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
            if (!r.rowCount) { await c.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`); console.log(`  + створено базу ${dbName}`); }
        } finally { await c.end(); }
        return dbName;
    } catch (e) {
        console.log('  i Пропущено створення бази (хмарна БД або немає суперюзера):', e.message);
        return '';
    }
}

async function ensureAppRole(client, dbName) {
    if (isCloudDb) return;
    try {
        const sql = fs.readFileSync(INIT_ROLE_SQL, 'utf8').replace(/DATABASE myproject/g, `DATABASE "${dbName || 'myproject'}"`);
        const exists = (await client.query(`SELECT 1 FROM pg_roles WHERE rolname = 'app_user'`)).rowCount > 0;
        if (!exists) {
            await client.query(sql);
            console.log('  + створено роль app_user');
            return;
        }
        await client.query(sql.replace(/^\s*CREATE ROLE[^;]*;/m, ''));
    } catch (e) {
        console.log('  i Пропущено створення ролі app_user (хмарна БД):', e.message);
    }
}

(async () => {
    const dbName = await ensureDatabase();
    let client = null;
    for (let attempt = 1; attempt <= 15; attempt++) {
        const attemptClient = new Client({ connectionString: url, ssl });
        try {
            await attemptClient.connect();
            client = attemptClient;
            break;
        } catch (err) {
            await attemptClient.end().catch(() => {});
            console.log(`[Migrate] Очікування бази даних (спроба ${attempt}/15): ${err.message}`);
            await new Promise(r => setTimeout(r, 3000));
        }
    }
    if (!client) throw new Error("Не вдалося підключитися до бази даних після 15 спроб");

    try {
        let hasAppUser = false;
        try {
            hasAppUser = (await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'app_user'")).rowCount > 0;
            if (!hasAppUser) {
                try {
                    await client.query("CREATE ROLE app_user");
                    hasAppUser = true;
                    console.log("  + створено роль app_user");
                } catch {
                    // Normal in cloud DBs where user doesn't have CREATEROLE
                }
            }
        } catch {
            // Cannot query pg_roles in some restricted environments
        }

        await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
            version integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
        const applied = new Set((await client.query('SELECT version FROM schema_migrations')).rows.map(r => r.version));

        const files = fs.readdirSync(SQL_DIR).filter(f => FILE_RE.test(f)).sort();
        let done = 0;
        for (const file of files) {
            const [, ver, name] = file.match(FILE_RE);
            const version = parseInt(ver, 10);
            if (applied.has(version)) { console.log(`  = ${file} (вже застосовано)`); continue; }
            if (DEMO_DATA.has(version) && !withDemo) { console.log(`  - ${file} (демо-дані, пропущено; --with-demo-data щоб застосувати)`); continue; }

            let sql = fs.readFileSync(path.join(SQL_DIR, file), 'utf8');
            if (!hasAppUser) {
                // Видаляємо як цілі блоки DO $$ ... app_user ... $$;, так і окремі GRANT ... TO app_user;
                // щоб не залишати порожні конструкції IF ... THEN END IF; які спричиняють синтаксичну помилку в PL/pgSQL
                sql = sql.replace(/DO\s+\$\$[\s\S]*?pg_roles[\s\S]*?app_user[\s\S]*?\$\$;/gi, '-- [cloud-db] skipped app_user DO block');
                sql = sql.replace(/GRANT\s+[^;]+TO\s+app_user\s*;/gi, '-- [cloud-db] skipped grant to app_user');
            }

            try {
                await client.query('BEGIN');
                await client.query(sql);
                await client.query('INSERT INTO schema_migrations (version, name) VALUES ($1, $2)', [version, name]);
                await client.query('COMMIT');
                console.log(`  ✓ ${file}`);
                done++;
            } catch (e) {
                await client.query('ROLLBACK').catch(() => {});
                console.error(`  ✗ ${file}: ${e.code} ${e.message}\n  Файл відкочено повністю; наступні не застосовувались.`);
                process.exitCode = 1;
                return;
            }
        }
        console.log(done ? `Застосовано міграцій: ${done}.` : 'Нових міграцій немає.');
    } finally {
        await client.end();
    }
})().catch(e => { console.error(e.message); process.exit(1); });
