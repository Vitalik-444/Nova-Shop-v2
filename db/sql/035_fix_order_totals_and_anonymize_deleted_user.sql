-- 035_fix_order_totals_and_anonymize_deleted_user.sql
-- 1) Виправляє view order_totals: LEFT JOIN users, щоб замовлення видалених покупців
--    (buyer_id IS NULL) зберігали коректну суму замість 0 в адмін-панелі.
-- 2) Гарантує наявність аналітичних view admin_stats_overview та admin_stats_category_sales
--    навіть якщо демо-міграцію 017 пропущено (без --with-demo-data).
-- 3) Оновлює delete_user_account(): перед видаленням користувача очищує персональні дані
--    (customer_data) у його замовленнях, зберігаючи самі замовлення та позиції для статистики.

CREATE OR REPLACE VIEW order_totals AS
SELECT o.id AS order_id,
       o.buyer_id,
       u.full_name AS buyer,
       o.status,
       o.created_at,
       COUNT(oi.order_id) AS items_count,
       COALESCE(SUM(oi.quantity * oi.price_at_purchase), 0) AS total_amount
FROM orders o
         LEFT JOIN users u ON u.id = o.buyer_id
         LEFT JOIN order_items oi ON oi.order_id = o.id
GROUP BY o.id, o.buyer_id, u.full_name, o.status, o.created_at;

CREATE OR REPLACE VIEW admin_stats_overview AS
SELECT
    COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.subtotal ELSE 0 END), 0)::numeric(12,2) AS total_revenue,
    COUNT(DISTINCT o.id)::int AS total_orders,
    COUNT(DISTINCT CASE WHEN o.status = 'delivered' THEN o.id END)::int AS delivered_orders,
    COUNT(DISTINCT CASE WHEN o.status = 'shipped' THEN o.id END)::int AS shipped_orders,
    COUNT(DISTINCT CASE WHEN o.status = 'paid' THEN o.id END)::int AS paid_orders,
    COUNT(DISTINCT CASE WHEN o.status = 'pending' THEN o.id END)::int AS pending_orders,
    COUNT(DISTINCT CASE WHEN o.status = 'cancelled' THEN o.id END)::int AS cancelled_orders,
    COALESCE(
        ROUND(
            SUM(CASE WHEN o.status <> 'cancelled' THEN oi.subtotal ELSE 0 END) /
            NULLIF(COUNT(DISTINCT CASE WHEN o.status <> 'cancelled' THEN o.id END), 0),
            2
        ),
        0
    )::numeric(10,2) AS average_order_value,
    (SELECT COUNT(*)::int FROM users) AS total_users,
    (SELECT COUNT(*)::int FROM users WHERE created_at >= now() - INTERVAL '30 days') AS new_users_30d,
    (SELECT COUNT(*)::int FROM products) AS total_products,
    (SELECT COUNT(*)::int FROM products WHERE stock <= 5) AS low_stock_count
FROM orders o
LEFT JOIN (
    SELECT order_id, SUM(quantity * price_at_purchase) AS subtotal
    FROM order_items
    GROUP BY order_id
) oi ON oi.order_id = o.id;

CREATE OR REPLACE VIEW admin_stats_category_sales AS
SELECT
    c.id AS category_id,
    c.name AS category_slug,
    COALESCE(SUM(oi.quantity), 0)::int AS units_sold,
    COALESCE(SUM(oi.quantity * oi.price_at_purchase), 0)::numeric(12,2) AS revenue,
    COUNT(DISTINCT oi.order_id)::int AS orders_count
FROM categories c
LEFT JOIN products p ON p.category_id = c.id
LEFT JOIN (
    SELECT oi.product_id, oi.order_id, oi.quantity, oi.price_at_purchase
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.status <> 'cancelled'
) oi ON oi.product_id = p.id
GROUP BY c.id, c.name
ORDER BY revenue DESC, units_sold DESC;

CREATE OR REPLACE FUNCTION delete_user_account(p_target_user_id int, p_actor_user_id int)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor_role text;
BEGIN
    SELECT role INTO v_actor_role
    FROM users
    WHERE id = p_actor_user_id;

    IF v_actor_role IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Видаляти користувачів може лише адміністратор'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_target_user_id = p_actor_user_id THEN
        RAISE EXCEPTION 'Не можна видалити самого себе'
            USING ERRCODE = 'check_violation';
    END IF;

    -- Очищуємо контактні дані та адресу доставки в замовленнях перед видаленням покупця
    UPDATE orders
    SET customer_data = NULL
    WHERE buyer_id = p_target_user_id
      AND customer_data IS NOT NULL;

    DELETE FROM users WHERE id = p_target_user_id;
    RETURN FOUND;
END;
$$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        GRANT SELECT ON order_totals TO app_user;
        GRANT SELECT ON admin_stats_overview TO app_user;
        GRANT SELECT ON admin_stats_category_sales TO app_user;
        GRANT EXECUTE ON FUNCTION delete_user_account(int, int) TO app_user;
    END IF;
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Пропущено зміну привілеїв app_user у 035: недостатньо прав (%)', current_user;
END $$;
