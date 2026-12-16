-- 033_orders_for_statistics.sql
-- Додавання 40 різноманітних замовлень (27.11.2026 – 16.12.2026) у різних статусах
-- та за різними категоріями/продавцями для повноцінного відображення статистики в адмін-панелі.

DO $$
DECLARE
    v_order_id integer;
    v_buyer_id integer;
    v_product_id integer;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM products) OR NOT EXISTS (SELECT 1 FROM users) THEN
        RAISE NOTICE 'Пропущено 033: базові дані ще не завантажені';
        RETURN;
    END IF;

    IF EXISTS (SELECT 1 FROM orders WHERE created_at >= '2026-12-10T00:00:00+02:00'::timestamptz) THEN
        RAISE NOTICE 'Пропущено 033: грудневі замовлення для статистики вже присутні';
        RETURN;
    END IF;

    PERFORM setval(pg_get_serial_sequence('orders', 'id'), COALESCE((SELECT max(id) FROM orders), 1), true);

    -- Замовлення №143 (delivered, 2026-11-27T12:51:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'oleksandr.doroshenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-11-27T12:51:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MOB-SNY-335' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 349.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №144 (delivered, 2026-11-27T07:15:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'daryna.movchan@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-11-27T07:15:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MOB-LOG-338' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 99.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'VEH-LEG-345' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 189.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №145 (delivered, 2026-11-28T09:00:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'mykhailo.klymenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-11-28T09:00:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'HOM-DYS-341' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 699) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'KIT-KRP-348' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 48) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-YSL-355' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 45) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №146 (delivered, 2026-11-28T15:41:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'valentyna.rudenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-11-28T15:41:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'HOM-LEG-344' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 49.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №147 (delivered, 2026-11-29T14:55:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'yevhen.ponomarenko@ukr.net' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-11-29T14:55:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-KRP-347' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 245) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-CHA-354' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 162) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №148 (shipped, 2026-11-29T08:01:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'nadiia.zakharchenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'shipped', '2026-11-29T08:01:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'LAP-APP-350' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 1649) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'WOM-ZAR-357' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 69.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MOT-SHO-364' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 579) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №149 (shipped, 2026-11-30T08:19:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'denys.chumak@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'shipped', '2026-11-30T08:19:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'SPO-ADI-353' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 149) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №150 (paid, 2026-11-30T08:31:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'oksana.koval@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-11-30T08:31:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-IKE-356' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 219) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'WOM-PAN-363' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 79) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №151 (paid, 2026-12-01T10:06:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'anton.martyniuk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-12-01T10:06:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'KIT-PHI-359' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 129) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-GLA-EYE-002' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 19.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-DOL-DOL-009' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 69.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №152 (pending, 2026-12-01T13:31:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'svitlana.hrytsay@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'pending', '2026-12-01T13:31:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MEN-SEI-362' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 425) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №153 (pending, 2026-12-02T09:10:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'yurii.demchenko@ukr.net' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'pending', '2026-12-02T09:10:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-ESS-ESS-001' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 9.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-DIO-DIO-008' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 89.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №154 (cancelled, 2026-12-02T15:14:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'halyna.romanenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'cancelled', '2026-12-02T15:14:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-CHI-LIP-004' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 12.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-ANN-ANN-011' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 1899.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-BRD-FOO-018' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 8.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №155 (delivered, 2026-12-03T13:07:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'olena.kovalenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-03T13:07:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-CHA-CHA-007' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 129.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №156 (delivered, 2026-12-03T14:28:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'maks.bondarenko@ukr.net' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-03T14:28:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-GUC-GUC-010' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 79.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-BRD-BEE-017' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 12.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №157 (delivered, 2026-12-04T14:55:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'irina.shevchenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-04T14:55:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-FUR-BED-013' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 299.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-BRD-COO-020' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 4.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'HOM-DYS-341' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 699) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №158 (delivered, 2026-12-04T08:39:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'andriy.melnyk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-04T08:39:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-BRD-APP-016' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 1.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №159 (delivered, 2026-12-05T11:50:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'sofia.tkachenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-05T11:50:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-BRD-CHI-019' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 9.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'LAP-LOG-340' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 159) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №160 (shipped, 2026-12-05T07:22:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'bohdan.kravchenko@ukr.net' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'shipped', '2026-12-05T07:22:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'SMA-SNY-336' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 1199) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'HOM-DYS-343' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 549) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'LAP-APP-350' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 1649) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №161 (shipped, 2026-12-06T09:18:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'natalia.moroz@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'shipped', '2026-12-06T09:18:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MOB-LOG-339' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 114.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №162 (paid, 2026-12-06T12:30:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'dmytro.pavlenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-12-06T12:30:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-DYS-342' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 429) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-KRP-349' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 16.5) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №163 (paid, 2026-12-07T09:23:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'yulia.savchenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-12-07T09:23:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'VEH-LEG-345' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 189.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MEN-NIK-352' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 139.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'KIT-PHI-359' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 129) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №164 (pending, 2026-12-07T07:32:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'taras.lysenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'pending', '2026-12-07T07:32:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'KIT-KRP-348' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 48) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №165 (pending, 2026-12-08T16:11:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'vasyl.romaniuk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'pending', '2026-12-08T16:11:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'TAB-SAM-351' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 449) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'WOM-ZAR-358' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 89.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №166 (cancelled, 2026-12-08T13:27:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'viktoriia.kovalchuk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'cancelled', '2026-12-08T13:27:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-CHA-354' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 162) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'SUN-RAY-361' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 185) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-CHI-LIP-004' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 12.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №167 (delivered, 2026-12-09T09:08:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'yaroslav.polishchuk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-09T09:08:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'WOM-ZAR-357' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 69.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №168 (delivered, 2026-12-09T09:37:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'anastasiia.melnychuk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-09T09:37:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'SKI-CLI-360' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 68) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-VEL-POW-003' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 14.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №169 (delivered, 2026-12-10T08:12:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'artem.boyko@ukr.net' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-10T08:12:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'WOM-PAN-363' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 79) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-CAL-CAL-006' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 49.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-FUR-BED-013' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 299.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №170 (delivered, 2026-12-10T11:25:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'oksana.kuzmenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-10T11:25:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-GLA-EYE-002' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 19.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №171 (delivered, 2026-12-11T09:23:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'serhii.vasyliev@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'delivered', '2026-12-11T09:23:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'BEA-NAI-NAI-005' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 8.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-ANN-ANN-012' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 2499.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №172 (shipped, 2026-12-11T13:20:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'mariia.oliynyk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'shipped', '2026-12-11T13:20:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-DIO-DIO-008' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 89.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-BAT-WOO-015' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 799.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'SMA-SNY-336' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 1199) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №173 (shipped, 2026-12-12T16:04:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'pavlo.tkach@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'shipped', '2026-12-12T16:04:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-ANN-ANN-011' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 1899.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №174 (paid, 2026-12-12T11:13:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'tetiana.lytvyn@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-12-12T11:13:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-KNO-KNO-014' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 499.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MOB-SNY-335' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 349.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №175 (shipped, 2026-12-13T17:57:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'roman.hrytsenko@ukr.net' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'shipped', '2026-12-13T17:57:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-BRD-BEE-017' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 12.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MOB-LOG-338' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 99.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'VEH-LEG-345' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 189.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №176 (paid, 2026-12-13T07:30:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'kateryna.marchenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-12-13T07:30:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-BRD-COO-020' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 4.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №177 (shipped, 2026-12-14T08:52:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'vladyslav.sydorenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'shipped', '2026-12-14T08:52:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MOB-SNY-337' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 279) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'HOM-LEG-344' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 49.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №178 (paid, 2026-12-14T07:39:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'alina.honcharuk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-12-14T07:39:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'LAP-LOG-340' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 159) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-KRP-347' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 245) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FRA-CHA-354' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 162) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №179 (pending, 2026-12-15T11:33:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'ihor.kravchuk@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'pending', '2026-12-15T11:33:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'HOM-DYS-343' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 549) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №180 (paid, 2026-12-15T08:29:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'stanislav.zaitsev@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-12-15T08:29:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'HOM-LEG-346' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 79.99) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'SPO-ADI-353' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 149) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №181 (pending, 2026-12-16T09:05:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'marta.fedorenko@gmail.com' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'pending', '2026-12-16T09:05:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'GRO-KRP-349' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 3, 16.5) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'FUR-IKE-356' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 219) ON CONFLICT (order_id, product_id) DO NOTHING;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'WOM-PAN-363' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 2, 79) ON CONFLICT (order_id, product_id) DO NOTHING;

    -- Замовлення №182 (paid, 2026-12-16T13:41:00.000Z)
    SELECT id INTO v_buyer_id FROM users WHERE email = 'nazar.babych@ukr.net' LIMIT 1;
    IF v_buyer_id IS NULL THEN SELECT id INTO v_buyer_id FROM users ORDER BY id LIMIT 1; END IF;
    INSERT INTO orders (buyer_id, status, created_at) VALUES (v_buyer_id, 'paid', '2026-12-16T13:41:00.000Z'::timestamptz) RETURNING id INTO v_order_id;
    SELECT id INTO v_product_id FROM products WHERE attributes->>'sku' = 'MEN-NIK-352' LIMIT 1;
    IF v_product_id IS NULL THEN SELECT id INTO v_product_id FROM products ORDER BY id LIMIT 1; END IF;
    INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (v_order_id, v_product_id, 1, 139.99) ON CONFLICT (order_id, product_id) DO NOTHING;

    PERFORM setval(pg_get_serial_sequence('orders', 'id'), COALESCE((SELECT max(id) FROM orders), 1), true);
END $$;
