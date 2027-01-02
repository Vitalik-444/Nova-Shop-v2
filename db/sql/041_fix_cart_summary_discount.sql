-- 041_fix_cart_summary_discount.sql: Врахування знижки (attributes->>'discount_percentage') у view cart_summary
CREATE OR REPLACE VIEW cart_summary AS
SELECT uc.user_id,
       p.id AS product_id,
       p.title,
       ROUND(
           p.price * (1 - LEAST(GREATEST(COALESCE((p.attributes->>'discount_percentage')::numeric, 0), 0), 100) / 100.0),
           2
       ) AS price,
       uc.quantity,
       ROUND(
           p.price * (1 - LEAST(GREATEST(COALESCE((p.attributes->>'discount_percentage')::numeric, 0), 0), 100) / 100.0),
           2
       ) * uc.quantity AS line_total
FROM user_cart uc
         JOIN products p ON p.id = uc.product_id;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        GRANT SELECT ON cart_summary TO app_user;
    END IF;
END $$;
