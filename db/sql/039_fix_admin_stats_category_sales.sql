-- 039_fix_admin_stats_category_sales.sql
-- Виправляє view admin_stats_category_sales: фільтрує скасовані замовлення (status <> 'cancelled')
-- до з'єднання з categories/products, щоб позиції скасованих замовлень не враховувалися
-- у units_sold та revenue.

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

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        GRANT SELECT ON admin_stats_category_sales TO app_user;
    END IF;
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Пропущено зміну привілеїв app_user у 039: недостатньо прав (%)', current_user;
END $$;
