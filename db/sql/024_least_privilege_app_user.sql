-- 024_least_privilege_app_user.sql
-- Запровадження принципу найменших привілеїв (Least Privilege) для ролі app_user
-- та посилення безпеки функцій аудиту / знижок (SECURITY DEFINER + перевірка ролі в БД).

-- 1. Робимо тригерну функцію аудиту замовлень SECURITY DEFINER,
--    щоб app_user не потребував прав INSERT на orders_audit.
CREATE OR REPLACE FUNCTION audit_orders()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO orders_audit (op, order_id, row_before, row_after)
    VALUES (TG_OP, coalesce(NEW.id, OLD.id), to_jsonb(OLD), to_jsonb(NEW));
    RETURN NULL;
END $$;

-- 2. Оновлюємо update_product_discount():
--    - SECURITY DEFINER (пише в product_discounts_audit без прямого INSERT для app_user)
--    - перевіряє реальну роль користувача p_user_id у таблиці users,
--      а не сліпо довіряє параметру p_is_admin із застосунку.
CREATE OR REPLACE FUNCTION update_product_discount(
    p_product_id int,
    p_discount numeric,
    p_user_id int,
    p_is_admin boolean DEFAULT false
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_caller_role text;
    v_caller_is_admin boolean;
    v_seller_id int;
    v_seller_role text;
    v_old_discount numeric;
    v_new_discount numeric;
BEGIN
    IF p_discount < 0 OR p_discount > 100 THEN
        RAISE EXCEPTION 'Знижка має бути у межах від 0 до 100%%'
            USING ERRCODE = 'check_violation';
    END IF;

    -- Перевірка фактичної ролі ініціатора в таблиці users
    SELECT role INTO v_caller_role
    FROM users
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Користувача #% не знайдено', p_user_id
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    v_caller_is_admin := (v_caller_role = 'admin');
    v_new_discount := ROUND(p_discount, 2);

    SELECT p.seller_id, u.role, COALESCE((p.attributes->>'discount_percentage')::numeric, 0)
    INTO v_seller_id, v_seller_role, v_old_discount
    FROM products p
    JOIN users u ON u.id = p.seller_id
    WHERE p.id = p_product_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Товар #% не знайдено', p_product_id
            USING ERRCODE = 'no_data_found';
    END IF;

    IF v_seller_role = 'admin' THEN
        IF NOT v_caller_is_admin THEN
            RAISE EXCEPTION 'Знижку на товари платформи може змінювати лише адміністратор'
                USING ERRCODE = 'insufficient_privilege';
        END IF;
    ELSE
        IF NOT v_caller_is_admin AND p_user_id <> v_seller_id THEN
            RAISE EXCEPTION 'Ви можете змінювати знижку лише на власні товари'
                USING ERRCODE = 'insufficient_privilege';
        END IF;
    END IF;

    UPDATE products
    SET attributes = jsonb_set(
        COALESCE(attributes, '{}'::jsonb),
        '{discount_percentage}',
        to_jsonb(v_new_discount)
    )
    WHERE id = p_product_id;

    INSERT INTO product_discounts_audit (product_id, old_discount, new_discount, changed_by_user_id)
    VALUES (p_product_id, v_old_discount, v_new_discount, p_user_id);

    RETURN v_new_discount;
END;
$$;

-- 3. Точкове розмежування прав для app_user (без зайвих DELETE/INSERT/UPDATE).
--    На хмарних БД (наприклад Render), де мігратор не є роллю postgres або app_user відсутня,
--    блок безпечно пропускає недоступні операції замість падіння деплою.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        IF pg_has_role(current_user, 'postgres', 'MEMBER') THEN
            ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
                REVOKE INSERT, UPDATE, DELETE ON TABLES FROM app_user;
        END IF;

        -- Скидаємо всі права на всі наявні таблиці, щоб видати точково
        REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM app_user;

        -- Таблиці аудиту: лише читання (запис іде через SECURITY DEFINER тригер/функцію)
        GRANT SELECT ON TABLE orders_audit, product_discounts_audit TO app_user;

        -- Замовлення: читання, створення, оновлення статусу; DELETE заборонено
        GRANT SELECT, INSERT, UPDATE ON TABLE orders TO app_user;
        GRANT SELECT, INSERT ON TABLE order_items TO app_user;

        -- Категорії: читання та додавання нових; редагування/видалення заборонено
        GRANT SELECT, INSERT ON TABLE categories TO app_user;

        -- Користувачі, товари, кошик, обране, відгуки, перегляди
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
            users,
            products,
            user_cart,
            user_favorites,
            product_reviews,
            user_viewed_products
        TO app_user;

        -- Логи асистента: без видалення
        IF to_regclass('public.assistant_logs') IS NOT NULL THEN
            GRANT SELECT, INSERT, UPDATE ON TABLE assistant_logs TO app_user;
        END IF;

        -- Представлення (Views): лише читання
        IF to_regclass('public.order_totals') IS NOT NULL THEN
            GRANT SELECT ON TABLE order_totals TO app_user;
        END IF;
        IF to_regclass('public.cart_summary') IS NOT NULL THEN
            GRANT SELECT ON TABLE cart_summary TO app_user;
        END IF;
        IF to_regclass('public.admin_stats_overview') IS NOT NULL THEN
            GRANT SELECT ON TABLE admin_stats_overview TO app_user;
        END IF;
        IF to_regclass('public.admin_stats_category_sales') IS NOT NULL THEN
            GRANT SELECT ON TABLE admin_stats_category_sales TO app_user;
        END IF;

        -- Послідовності для таблиць, у які app_user має право INSERT
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
        IF to_regclass('public.orders_audit_id_seq') IS NOT NULL THEN
            REVOKE ALL ON SEQUENCE orders_audit_id_seq FROM app_user;
        END IF;
        IF to_regclass('public.product_discounts_audit_id_seq') IS NOT NULL THEN
            REVOKE ALL ON SEQUENCE product_discounts_audit_id_seq FROM app_user;
        END IF;

        GRANT EXECUTE ON FUNCTION update_product_discount(int, numeric, int, boolean) TO app_user;
    END IF;
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Пропущено зміну привілеїв app_user: недостатньо прав у поточної ролі (%)', current_user;
END $$;
