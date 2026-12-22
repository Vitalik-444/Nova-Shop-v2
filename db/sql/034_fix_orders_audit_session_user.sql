-- 034_fix_orders_audit_session_user.sql
-- Через SECURITY DEFINER у audit_orders() значення current_user повертало власника функції (postgres).
-- Використовуємо session_user, щоб у changed_by фіксувався фактичний користувач сесії (наприклад app_user).

ALTER TABLE orders_audit
    ALTER COLUMN changed_by SET DEFAULT session_user;

CREATE OR REPLACE FUNCTION audit_orders()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO orders_audit (op, order_id, row_before, row_after, changed_by)
    VALUES (TG_OP, coalesce(NEW.id, OLD.id), to_jsonb(OLD), to_jsonb(NEW), session_user);
    RETURN NULL;
END $$;
