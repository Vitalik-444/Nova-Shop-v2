-- 029_order_status_integrity_and_categories_crud.sql
-- 1) Тригер цілісності статусів замовлень:
--    - забороняє недопустимі переходи статусів (напр. delivered -> pending або зміна cancelled)
--    - при скасуванні замовлення (status -> 'cancelled') повертає залишки товарів на склад
-- 2) Розширення прав app_user на categories (SELECT, INSERT, UPDATE, DELETE) для повного CRUD у адмін-панелі

CREATE OR REPLACE FUNCTION enforce_order_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_allowed boolean := false;
BEGIN
    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
        RETURN NEW;
    END IF;

    v_allowed := CASE OLD.status
        WHEN 'pending' THEN NEW.status IN ('paid', 'shipped', 'delivered', 'cancelled')
        WHEN 'paid' THEN NEW.status IN ('shipped', 'delivered', 'cancelled')
        WHEN 'shipped' THEN NEW.status IN ('delivered', 'cancelled')
        ELSE false
    END;

    IF NOT v_allowed THEN
        RAISE EXCEPTION 'Неприпустимий перехід статусу замовлення: % -> %', OLD.status, NEW.status
            USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.status = 'cancelled' THEN
        UPDATE products p
        SET stock = p.stock + oi.quantity
        FROM order_items oi
        WHERE oi.order_id = NEW.id
          AND oi.product_id = p.id;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_status_integrity ON orders;
CREATE TRIGGER trg_orders_status_integrity
BEFORE UPDATE OF status ON orders
FOR EACH ROW
EXECUTE FUNCTION enforce_order_status_transition();

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE categories TO app_user;
    END IF;
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Пропущено зміну привілеїв app_user на categories: недостатньо прав (%)', current_user;
END $$;
