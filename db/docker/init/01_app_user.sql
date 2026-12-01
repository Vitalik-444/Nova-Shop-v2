-- Виконується ОДИН раз, коли Postgres створює порожній том
-- (docker-entrypoint-initdb.d). Змінили цей файл → docker compose down -v.
-- Роль застосунку з мінімальними правами: точкові права видаються міграціями
-- (див. db/sql/024_least_privilege_app_user.sql). Схему змінює лише мігратор (postgres).
CREATE ROLE app_user LOGIN PASSWORD 'app_pass';
GRANT CONNECT ON DATABASE myproject TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;

-- За замовчуванням для майбутніх об'єктів — лише читання (запис видається явно в міграціях)
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    GRANT SELECT ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO app_user;
