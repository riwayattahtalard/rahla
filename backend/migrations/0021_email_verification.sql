-- Email verification: a 6-digit code sent at sign-up (stored as an HMAC,
-- like the reset code), a few attempts per code.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_code TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_expiry TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_attempts INT NOT NULL DEFAULT 0;

-- Google / Apple accounts come with an address the provider has verified.
UPDATE users SET email_verified_at = created_at
WHERE email_verified_at IS NULL AND provider IS NOT NULL AND provider <> 'local';
