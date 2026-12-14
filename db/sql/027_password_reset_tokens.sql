CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash text PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    used_at timestamptz
);

CREATE INDEX IF NOT EXISTS password_reset_tokens_user_created_idx
    ON password_reset_tokens (user_id, created_at DESC);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        BEGIN
            GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE password_reset_tokens TO app_user;
        EXCEPTION
            WHEN insufficient_privilege THEN
                RAISE NOTICE 'Skipped password reset token grants: insufficient privileges for %', current_user;
        END;
    END IF;
END $$;
