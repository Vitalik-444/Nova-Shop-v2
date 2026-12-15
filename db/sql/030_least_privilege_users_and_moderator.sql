-- 030_least_privilege_users_and_moderator.sql
-- 1) Винесення видалення користувача у SECURITY DEFINER-функцію delete_user_account()
--    та відкликання прямого DELETE ON TABLE users у ролі app_user.
-- 2) Надання app_user прав на виконання delete_user_account().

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

    DELETE FROM users WHERE id = p_target_user_id;
    RETURN FOUND;
END;
$$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        REVOKE DELETE ON TABLE users FROM app_user;
        GRANT EXECUTE ON FUNCTION delete_user_account(int, int) TO app_user;
    END IF;
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Пропущено зміну привілеїв app_user на users: недостатньо прав (%)', current_user;
END $$;
