package postgres

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

type authRepository struct {
	db *sqlx.DB
}

func NewAuthRepository(db *sqlx.DB) domain.AuthRepository {
	return &authRepository{db: db}
}

// userColumns is the column list every user lookup selects.
const userColumns = `id, email, password_hash, full_name, provider,
	COALESCE(provider_id, '') AS provider_id, reset_token, reset_expiry, reset_attempts,
	token_version, COALESCE(city, '') AS city, COALESCE(country, '') AS country,
	is_admin, email_verified_at IS NOT NULL AS email_verified, created_at, updated_at`

func (r *authRepository) Create(ctx context.Context, user *domain.User) error {
	query := `
		INSERT INTO users (id, email, password_hash, full_name, provider, provider_id, city, country, created_at, updated_at, email_verified_at)
		VALUES (:id, :email, :password_hash, :full_name, :provider, :provider_id, :city, :country, :created_at, :updated_at,
		        CASE WHEN :email_verified THEN now() END)`
	if _, err := r.db.NamedExecContext(ctx, query, user); err != nil {
		// Two sign-ups racing for the same email: the unique index decides.
		if pqErr, ok := err.(*pq.Error); ok && pqErr.Code == "23505" {
			return apperror.Conflict("an account with this email already exists")
		}
		return fmt.Errorf("create user: %w", err)
	}
	return nil
}

func (r *authRepository) getOne(ctx context.Context, what, where string, args ...interface{}) (*domain.User, error) {
	user := &domain.User{}
	if err := r.db.GetContext(ctx, user, `SELECT `+userColumns+` FROM users WHERE `+where, args...); err != nil {
		if err == sql.ErrNoRows {
			return nil, apperror.NotFound("user not found")
		}
		return nil, fmt.Errorf("get user by %s: %w", what, err)
	}
	return user, nil
}

func (r *authRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	return r.getOne(ctx, "id", `id = $1`, id)
}

// GetByEmail ignores case (emails are stored lower-case since migration 0016,
// lower() also matches older rows that could not be converted).
func (r *authRepository) GetByEmail(ctx context.Context, email string) (*domain.User, error) {
	return r.getOne(ctx, "email", `lower(email) = lower($1)`, email)
}

func (r *authRepository) GetByProvider(ctx context.Context, provider, providerID string) (*domain.User, error) {
	return r.getOne(ctx, "provider", `provider = $1 AND provider_id = $2`, provider, providerID)
}

// Update saves the profile fields. Reset codes and sessions have their own
// methods, so a profile edit can never cancel a reset or revive a session.
func (r *authRepository) Update(ctx context.Context, user *domain.User) error {
	query := `
		UPDATE users
		SET email = $1, password_hash = $2, full_name = $3, city = $4, country = $5, updated_at = $6
		WHERE id = $7`
	if _, err := r.db.ExecContext(ctx, query,
		user.Email, user.Password, user.FullName, user.City, user.Country, user.UpdatedAt, user.ID,
	); err != nil {
		return fmt.Errorf("update user: %w", err)
	}
	return nil
}

func (r *authRepository) SetResetCode(ctx context.Context, id uuid.UUID, codeHash string, expiry time.Time) error {
	if _, err := r.db.ExecContext(ctx,
		`UPDATE users SET reset_token = $1, reset_expiry = $2, reset_attempts = 0 WHERE id = $3`,
		codeHash, expiry, id); err != nil {
		return fmt.Errorf("set reset code: %w", err)
	}
	return nil
}

func (r *authRepository) ClaimResetAttempt(ctx context.Context, id uuid.UUID, maxAttempts int) (string, error) {
	var hash string
	err := r.db.GetContext(ctx, &hash, `
		UPDATE users SET reset_attempts = reset_attempts + 1
		WHERE id = $1 AND reset_token IS NOT NULL AND reset_expiry > now() AND reset_attempts < $2
		RETURNING reset_token`, id, maxAttempts)
	if err == sql.ErrNoRows {
		return "", apperror.NotFound("no valid reset code")
	}
	if err != nil {
		return "", fmt.Errorf("claim reset attempt: %w", err)
	}
	return hash, nil
}

func (r *authRepository) CompletePasswordReset(ctx context.Context, id uuid.UUID, codeHash, passwordHash string) (bool, error) {
	res, err := r.db.ExecContext(ctx, `
		UPDATE users SET password_hash = $1, reset_token = NULL, reset_expiry = NULL, reset_attempts = 0,
		       token_version = token_version + 1, updated_at = now()
		WHERE id = $2 AND reset_token = $3`, passwordHash, id, codeHash)
	if err != nil {
		return false, fmt.Errorf("complete password reset: %w", err)
	}
	n, err := res.RowsAffected()
	if err != nil || n != 1 {
		return false, err
	}
	return true, r.closeAllSessions(ctx, id)
}

func (r *authRepository) SetVerifyCode(ctx context.Context, id uuid.UUID, codeHash string, ttl, cooldown time.Duration) (bool, error) {
	// The cooldown is checked in the same statement: two requests at once
	// can't both send a code.
	res, err := r.db.ExecContext(ctx, `
		UPDATE users SET verify_code = $1, verify_expiry = now() + $2 * interval '1 second', verify_attempts = 0
		WHERE id = $3 AND email_verified_at IS NULL
		  AND (verify_expiry IS NULL OR verify_expiry < now() + $4 * interval '1 second')`,
		codeHash, ttl.Seconds(), id, (ttl - cooldown).Seconds())
	if err != nil {
		return false, fmt.Errorf("set verify code: %w", err)
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

func (r *authRepository) ClaimVerifyAttempt(ctx context.Context, id uuid.UUID, maxAttempts int) (string, error) {
	var hash string
	err := r.db.GetContext(ctx, &hash, `
		UPDATE users SET verify_attempts = verify_attempts + 1
		WHERE id = $1 AND verify_code IS NOT NULL AND verify_expiry > now() AND verify_attempts < $2
		RETURNING verify_code`, id, maxAttempts)
	if err == sql.ErrNoRows {
		return "", apperror.NotFound("no valid verification code")
	}
	if err != nil {
		return "", fmt.Errorf("claim verify attempt: %w", err)
	}
	return hash, nil
}

func (r *authRepository) CompleteEmailVerification(ctx context.Context, id uuid.UUID, codeHash string) (bool, error) {
	res, err := r.db.ExecContext(ctx, `
		UPDATE users SET email_verified_at = now(), verify_code = NULL, verify_expiry = NULL, verify_attempts = 0, updated_at = now()
		WHERE id = $1 AND verify_code = $2`, id, codeHash)
	if err != nil {
		return false, fmt.Errorf("complete email verification: %w", err)
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

func (r *authRepository) ClaimUnverifiedAccount(ctx context.Context, id uuid.UUID) error {
	res, err := r.db.ExecContext(ctx, `
		UPDATE users SET password_hash = '', email_verified_at = now(), token_version = token_version + 1,
		       verify_code = NULL, verify_expiry = NULL, reset_token = NULL, reset_expiry = NULL, updated_at = now()
		WHERE id = $1 AND email_verified_at IS NULL`, id)
	if err != nil {
		return fmt.Errorf("claim unverified account: %w", err)
	}
	if n, err := res.RowsAffected(); err != nil || n == 0 {
		return err // a verified account: its sessions stay
	}
	return r.closeAllSessions(ctx, id)
}

func (r *authRepository) RevokeSessions(ctx context.Context, id uuid.UUID) error {
	if _, err := r.db.ExecContext(ctx, `UPDATE users SET token_version = token_version + 1 WHERE id = $1`, id); err != nil {
		return fmt.Errorf("revoke sessions: %w", err)
	}
	return r.closeAllSessions(ctx, id)
}

// closeAllSessions follows a token_version bump: the version already stops
// every token; this keeps the list of devices truthful.
func (r *authRepository) closeAllSessions(ctx context.Context, userID uuid.UUID) error {
	if _, err := r.db.ExecContext(ctx,
		`UPDATE auth_sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`, userID); err != nil {
		return fmt.Errorf("close sessions: %w", err)
	}
	return nil
}

const sessionColumns = `id, user_id, device_name, token_hash, previous_hash, rotated_at,
	created_at, last_used_at, expires_at, revoked_at`

func (r *authRepository) CreateSession(ctx context.Context, s *domain.Session) error {
	if _, err := r.db.ExecContext(ctx, `
		DELETE FROM auth_sessions
		WHERE user_id = $1 AND (expires_at < now() - interval '30 days' OR revoked_at < now() - interval '30 days')`,
		s.UserID); err != nil {
		return fmt.Errorf("prune sessions: %w", err)
	}
	if _, err := r.db.ExecContext(ctx, `
		INSERT INTO auth_sessions (id, user_id, device_name, token_hash, expires_at)
		VALUES ($1, $2, $3, $4, $5)`, s.ID, s.UserID, s.DeviceName, s.TokenHash, s.ExpiresAt); err != nil {
		return fmt.Errorf("create session: %w", err)
	}
	return nil
}

func (r *authRepository) GetSession(ctx context.Context, id uuid.UUID) (*domain.Session, error) {
	var s domain.Session
	err := r.db.GetContext(ctx, &s, `SELECT `+sessionColumns+` FROM auth_sessions WHERE id = $1`, id)
	if err == sql.ErrNoRows {
		return nil, apperror.NotFound("session not found")
	}
	if err != nil {
		return nil, fmt.Errorf("get session: %w", err)
	}
	return &s, nil
}

func (r *authRepository) RotateSession(ctx context.Context, userID, id uuid.UUID, oldHash, newHash string, expires time.Time, deviceName string) (bool, error) {
	res, err := r.db.ExecContext(ctx, `
		UPDATE auth_sessions
		SET previous_hash = token_hash, token_hash = $4, rotated_at = now(), last_used_at = now(), expires_at = $5,
		    device_name = CASE WHEN device_name = '' THEN $6 ELSE device_name END
		WHERE id = $1 AND user_id = $2 AND token_hash = $3 AND revoked_at IS NULL AND expires_at > now()`,
		id, userID, oldHash, newHash, expires, deviceName)
	if err != nil {
		return false, fmt.Errorf("rotate session: %w", err)
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

func (r *authRepository) RotateSessionAgain(ctx context.Context, userID, id uuid.UUID, previousHash, newHash string, expires, since time.Time) (bool, error) {
	// rotated_at stays: the grace period counts from the first renewal.
	res, err := r.db.ExecContext(ctx, `
		UPDATE auth_sessions
		SET token_hash = $4, last_used_at = now(), expires_at = $5
		WHERE id = $1 AND user_id = $2 AND previous_hash = $3 AND rotated_at > $6
		  AND revoked_at IS NULL AND expires_at > now()`,
		id, userID, previousHash, newHash, expires, since)
	if err != nil {
		return false, fmt.Errorf("rotate session again: %w", err)
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

func (r *authRepository) RevokeSession(ctx context.Context, userID, id uuid.UUID) (bool, error) {
	res, err := r.db.ExecContext(ctx,
		`UPDATE auth_sessions SET revoked_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`, id, userID)
	if err != nil {
		return false, fmt.Errorf("revoke session: %w", err)
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

func (r *authRepository) ListSessions(ctx context.Context, userID uuid.UUID) ([]domain.Session, error) {
	sessions := []domain.Session{}
	if err := r.db.SelectContext(ctx, &sessions, `
		SELECT `+sessionColumns+` FROM auth_sessions
		WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
		ORDER BY last_used_at DESC`, userID); err != nil {
		return nil, fmt.Errorf("list sessions: %w", err)
	}
	return sessions, nil
}

func (r *authRepository) Delete(ctx context.Context, id uuid.UUID) error {
	tx, err := r.db.BeginTxx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	steps := []string{
		// Hand owned circles over to the member who joined first...
		`UPDATE circles c SET owner_id = (
		     SELECT m.user_id FROM circle_members m
		     WHERE m.circle_id = c.id AND m.user_id <> $1
		     ORDER BY m.joined_at LIMIT 1)
		 WHERE c.owner_id = $1
		   AND EXISTS (SELECT 1 FROM circle_members m WHERE m.circle_id = c.id AND m.user_id <> $1)`,
		// ...and delete the ones nobody else is in.
		`DELETE FROM circles WHERE owner_id = $1`,
		// No foreign key on this table, so it doesn't cascade.
		`DELETE FROM user_quran_progress WHERE user_id = $1`,
		// Everything else cascades from users (see migrations/0004).
		`DELETE FROM users WHERE id = $1`,
	}
	for _, q := range steps {
		if _, err := tx.ExecContext(ctx, q, id); err != nil {
			return fmt.Errorf("delete user: %w", err)
		}
	}
	return tx.Commit()
}
