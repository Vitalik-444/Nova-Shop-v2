# Резервне копіювання та відновлення бази даних (Backup & Restore)

Цей каталог містить документацію та інструкції для повного резервного копіювання і відновлення PostgreSQL-бази **NovaShop** у бінарному custom-форматі (`pg_dump -Fc` / `pg_restore`).

> Custom-формат (`-Fc`) стискає дамп, підтримує вибіркове відновлення об'єктів, паралельне відновлення (`-j`) і коректно відтворює схеми, індекси, тригери, функції, view та послідовності (`SEQUENCE`).

---

## 1. Автоматизовані скрипти проєкту

```bash
# Створити дамп у db/backup/dumps/novashop_YYYY-MM-DD_HH-MM-SS.dump
# та вивести контрольну кількість рядків у таблицях до бекапу
npm run db:backup

# Відновити останній дамп у чисту тестову БД myproject_restore
# і звірити кількість рядків після відновлення
npm run db:restore

# Або вказати конкретний файл дампу та цільову БД:
node scripts/restore.js db/backup/dumps/novashop_2026-12-01.dump --target=myproject_restore
```

Скрипти автоматично визначають, чи використовувати локально встановлені `pg_dump`/`pg_restore`, чи виконувати команди всередині Docker-контейнера `db` (`docker compose exec -T db ...`).

---

## 2. Ручні команди через Docker Compose

### Крок 1. Фіксація кількості рядків ДО бекапу

```bash
docker compose exec -T db psql -U postgres -d myproject -c "
SELECT 'users' AS tbl, COUNT(*) FROM users
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items
UNION ALL SELECT 'product_reviews', COUNT(*) FROM product_reviews
UNION ALL SELECT 'orders_audit', COUNT(*) FROM orders_audit
UNION ALL SELECT 'product_discounts_audit', COUNT(*) FROM product_discounts_audit
ORDER BY tbl;
"
```

### Крок 2. Створення резервної копії (`pg_dump -Fc`)

Linux / macOS / Git Bash:
```bash
mkdir -p db/backup/dumps
docker compose exec -T db pg_dump -U postgres -d myproject -Fc > db/backup/dumps/novashop_backup.dump
```

Windows PowerShell:
```powershell
New-Item -ItemType Directory -Force -Path db/backup/dumps | Out-Null
docker compose exec -T db pg_dump -U postgres -d myproject -Fc | Set-Content -Path db/backup/dumps/novashop_backup.dump -Encoding Byte
```
*(або просто `npm run db:backup`, який коректно пише бінарний потік у файл на всіх ОС).*

### Крок 3. Створення чистої БД для перевірки відновлення

```bash
docker compose exec -T db psql -U postgres -d postgres -c "DROP DATABASE IF EXISTS myproject_restore;"
docker compose exec -T db psql -U postgres -d postgres -c "CREATE DATABASE myproject_restore;"
```

### Крок 4. Відновлення з дампу (`pg_restore`)

```bash
cat db/backup/dumps/novashop_backup.dump | docker compose exec -T db pg_restore -U postgres -d myproject_restore --no-owner --role=postgres
```

### Крок 5. Перевірка цілісності та кількості рядків ПІСЛЯ відновлення

```bash
docker compose exec -T db psql -U postgres -d myproject_restore -c "
SELECT 'users' AS tbl, COUNT(*) FROM users
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items
UNION ALL SELECT 'product_reviews', COUNT(*) FROM product_reviews
UNION ALL SELECT 'orders_audit', COUNT(*) FROM orders_audit
UNION ALL SELECT 'product_discounts_audit', COUNT(*) FROM product_discounts_audit
ORDER BY tbl;
"
```

Переконайтесь, що кількість рядків у кожній таблиці **до** бекапу та **після** відновлення повністю збігається, а тригери, функції (`update_product_discount`, `check_and_reserve_stock`) та view (`order_totals`, `cart_summary`, `admin_stats_overview`) присутні (`\df`, `\dv` у `psql`).
