## Домен курсового проєкту

Тема: база даних маркетплейсу.

## Ролі

- **Покупець** — шукає товари, керує кошиком та обраним, оформлює й відстежує замовлення.
- **Продавець** — виставляє товари на продаж, стежить за своїми продажами та залишками.
- **Модератор** — перевіряє відгуки та товари на відповідність правилам майданчика.
- **Адміністратор** — веде каталог категорій, аналізує роботу маркетплейсу в цілому.

## Сценарії використання

1. Які товари категорії X зараз є в наявності у продавця Y?
2. Які замовлення покупця Z ще не доставлені?
3. Скільки товарів продавець продав за останній місяць? (статистика)
4. Топ-10 найпопулярніших товарів за кількістю продажів за квартал. (статистика)
5. Який середній рейтинг товарів у кожній категорії? (статистика)
6. Які товари покупець додав в обране, але жодного разу не купив?
7. Хто з продавців має більше N товарів з рейтингом нижче 3?
8. Історія відгуків на конкретний товар (хто, коли, оцінка).
9. Які покупці не робили замовлень за останні 3 місяці?
10. Скільки нових продавців зареєструвалось цього семестру? (статистика)
11. Які товари зараз лежать у кошику покупця X і яка їх сумарна вартість?

## Рішення ON DELETE (Лабораторна 3, sql/004_constraints.sql)

| Зовнішній ключ | ON DELETE | Обґрунтування |
|---|---|---|
| categories.parent_id → categories.id | RESTRICT | Категорію з підкатегоріями видалити не можна — спершу переносять або видаляють дітей вручну |
| products.seller_id → users.id | RESTRICT | Продавця з активними товарами не можна видалити — спершу товари знімають з продажу |
| products.category_id → categories.id | RESTRICT | Категорію з товарами видаляти не можна — спершу товари переносять в іншу категорію |
| orders.buyer_id → users.id | SET NULL | Покупець може видалити акаунт, але історія замовлень має лишитись для аналітики |
| order_items.order_id → orders.id | CASCADE | Позиція замовлення без самого замовлення не має сенсу |
| order_items.product_id → products.id | RESTRICT | Товар, який колись купували, не можна видалити — зламає історію замовлень |
| user_cart.user_id → users.id | CASCADE | Кошик — тимчасові дані, прив'язані виключно до користувача |
| user_cart.product_id → products.id | CASCADE | Товар зняли з продажу — рядок у чужих кошиках втрачає сенс |
| user_favorites.user_id → users.id | CASCADE | Обране прив'язане виключно до користувача |
| user_favorites.product_id → products.id | CASCADE | Товар видалили — обране на нього більше не існує |
| product_reviews.product_id → products.id | CASCADE | Відгук без товару не має сенсу |
| product_reviews.buyer_id → users.id | SET NULL | Відгук — цінна публічна інформація, зберігається навіть якщо автор видалив акаунт |

## Наповнення даними (sql/005_bulk.sql)

Дані генеруються відтворювано через `generate_series` і `random()` при кожному `migrate` з чистої БД. Батьки беруться з `array_agg(id)` реальних таблиць, тому FK завжди join-сумісні, а розподіл по батьках рівномірний.

| Таблиця | Орієнтовний обсяг | NULL |
|---|---|---|
| users | +200 | — |
| products | +800 | description (~10%) |
| orders | +5000 | buyer_id (~5%, видалений акаунт) |
| order_items | ~12000–15000 | — |
| user_cart | ~400 | — |
| user_favorites | ~400 | — |
| product_reviews | ~1500–2200 | buyer_id (~5%), comment (~40%) |

## Як запустити

Передумови: Docker Desktop та Node.js 18+.

```bash
docker compose up -d
npm run db:migrate
npm run db:smoke
```

Перша команда піднімає PostgreSQL і pgAdmin у контейнерах. Друга застосовує всі міграції з `db/sql/` по порядку від ролі-мігратора (`postgres`). Третя перевіряє API та роботу БД від ролі `app_user` з мінімальними правами.

Для прямого виконання SQL-файлів лабораторних (`lab4.sql`, `lab5.sql`, `lab7.sql`):

```bash
docker compose exec -T db psql -U postgres -d myproject -v ON_ERROR_STOP=1 < db/queries/lab5.sql
docker compose exec -T db psql -U postgres -d myproject -v ON_ERROR_STOP=1 < db/queries/lab7.sql
```

### Відтворення з нуля

Якщо оновлювали `db/docker/init/*` або хочете перевірити повну відтворюваність:

```bash
docker compose down -v
docker compose up -d
npm run db:migrate:demo
npm run db:seed
npm run db:smoke
```

`down -v` видаляє том з даними, тому роль `app_user` і схема створюються заново з нуля.

### Підключення

Рядки підключення задаються у `.env` (див. `.env.example`): `DATABASE_URL` (роль `app_user`) та `DATABASE_MIGRATOR_URL` (роль `postgres`).

### Типові збої

- `28P01 password authentication failed` — не той рядок підключення, або роль `app_user` ще не створена (`docker compose down -v`, щоб `docker/init` виконався заново).
- `42501 permission denied` — це очікувана поведінка для DDL від `app_user`; для SELECT це означає, що бракує GRANT у міграції.
- `relation "..." does not exist` — `migrate` не запускали, або підключення йде до іншої БД.

### Статистичні звіти (Лабораторна робота №5)

Аналітичні запити та рекурсивний CTE (дерево категорій) містяться у `db/queries/lab5.sql` і підключені в адмін-панелі (`GET /api/admin.php?action=statistics` та `GET /api/admin.php?action=categoriesTree`).

### Серверна логіка та транзакції (Лабораторна робота №6)

Об'єкти бази додано міграціями `db/sql/006_views.sql`, `db/sql/007_functions.sql`, `db/sql/008_orders_audit.sql`, `db/sql/029_order_status_integrity_and_categories_crud.sql`, `db/sql/030_least_privilege_users_and_moderator.sql`:

- view `order_totals`, `cart_summary`, `admin_stats_overview`, `admin_stats_category_sales`;
- табличну функцію `product_reviews_history(product_id, limit)` і скалярну `check_and_reserve_stock(product_id, quantity)`, а також `SECURITY DEFINER`-функції `update_product_discount()` та `delete_user_account()`;
- тригери `orders_audit_trg` (`AFTER INSERT OR DELETE OR UPDATE OF status`) та `trg_orders_status_integrity` (`BEFORE UPDATE OF status`, перевіряє переходи статусів та повертає `stock` при `cancelled`).

### Мінімальні права ролі `app_user` та демонстрація відмови (Лабораторна робота №8)

Міграції `024_least_privilege_app_user.sql`, `029` та `030` застосовують принцип найменших привілеїв для `app_user`:
- `orders_audit`, `product_discounts_audit` — лише `SELECT` (запис відбувається через `SECURITY DEFINER` тригер/функцію);
- `orders` — `SELECT, INSERT, UPDATE` (без `DELETE`); `order_items` — `SELECT, INSERT` (без `UPDATE, DELETE`);
- `users` — `SELECT, INSERT, UPDATE` (без прямого `DELETE`, видалення йде через `SECURITY DEFINER`-функцію `delete_user_account()`);
- `schema_migrations` — доступ заборонено повністю; DDL (`ALTER TABLE`, `DROP TABLE`) — заборонено.

Приклад перевірки відмови (`42501 permission denied`) від імені `app_user`:

```sql
SET ROLE app_user;

-- 1. Спроба видалити або підробити запис аудиту:
DELETE FROM orders_audit WHERE id = 1;
-- ERROR:  permission denied for table orders_audit

-- 2. Спроба видалити замовлення або користувача напряму:
DELETE FROM orders WHERE id = 1;
-- ERROR:  permission denied for table orders
DELETE FROM users WHERE id = 1;
-- ERROR:  permission denied for table users

-- 3. Спроба змінити схему:
ALTER TABLE products ADD COLUMN test_col text;
-- ERROR:  must be owner of table products

RESET ROLE;
```

Оформлення замовлення (`POST /api/orders.php?action=create`) виконується в одній транзакції з блокуванням `SELECT ... FOR UPDATE`, викликом `check_and_reserve_stock()`, створенням `orders` / `order_items`, списанням `stock` та очищенням `user_cart`.