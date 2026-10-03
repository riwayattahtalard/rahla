-- Sessions can be revoked: every token carries the token_version it was issued
-- with, and raising it (password reset, "sign out everywhere") invalidates them.
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0;

-- Password-reset codes are stored hashed and wrong guesses are counted.
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_attempts INT NOT NULL DEFAULT 0;
-- Codes pending from before this change were stored in clear: drop them
-- (they expire after 15 minutes anyway).
UPDATE users SET reset_token = NULL, reset_expiry = NULL WHERE reset_token IS NOT NULL;

-- Emails are case-insensitive: store them lower-case, and make "A@x.com" and
-- "a@x.com" the same account. Rows that would collide are left alone and
-- reported, rather than failing the migration (and the server start).
UPDATE users u SET email = lower(btrim(u.email))
WHERE u.email <> lower(btrim(u.email))
  AND NOT EXISTS (SELECT 1 FROM users o WHERE o.id <> u.id AND lower(btrim(o.email)) = lower(btrim(u.email)));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM users GROUP BY lower(email) HAVING count(*) > 1) THEN
    RAISE WARNING 'users: some emails differ only by case; merge them, then create users_email_lower_key';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (lower(email));
  END IF;
END $$;
