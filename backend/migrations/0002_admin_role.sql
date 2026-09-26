-- Adds the admin role used to protect /api/admin/* routes.
-- Applied automatically at server start (see backend/migrations/embed.go).
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;

-- Then promote your own account (replace the email):
--   UPDATE users SET is_admin = true WHERE email = 'you@example.com';
