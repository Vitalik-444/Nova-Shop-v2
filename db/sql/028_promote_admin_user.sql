-- 028_promote_admin_user.sql
-- Персональний email видалено з репозиторію з міркувань безпеки.
-- Для призначення адміністратора використовуйте змінну оточення ADMIN_EMAIL або ручну команду:
-- UPDATE users SET role = 'admin' WHERE LOWER(email) = LOWER('<admin_email>') AND role <> 'admin';
SELECT 1;
