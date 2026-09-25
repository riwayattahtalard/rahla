-- Adds the admin role used to protect /api/admin/* routes.
-- Run once against an existing database:
--   docker exec -i quarn_db psql -U quarn_user -d quarn_db < backend/migrations_admin_role.sql
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;

-- Then promote your own account (replace the email):
--   UPDATE users SET is_admin = true WHERE email = 'you@example.com';
