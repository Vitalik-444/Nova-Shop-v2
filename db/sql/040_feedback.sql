-- 040_feedback.sql: Таблиця зворотного зв'язку / відгуків користувачів
CREATE TABLE IF NOT EXISTS feedback (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) > 0),
    email TEXT NOT NULL CHECK (char_length(trim(email)) > 0),
    comment TEXT NOT NULL CHECK (char_length(trim(comment)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_user_id ON feedback (user_id);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        GRANT SELECT, INSERT, DELETE ON feedback TO app_user;
        IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'feedback_id_seq') THEN
            GRANT USAGE, SELECT ON SEQUENCE feedback_id_seq TO app_user;
        END IF;
    END IF;
END $$;
