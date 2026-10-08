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
	return n == 1, err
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
	if _, err := r.db.ExecContext(ctx, `
		UPDATE users SET password_hash = '', email_verified_at = now(), token_version = token_version + 1,
		       verify_code = NULL, verify_expiry = NULL, reset_token = NULL, reset_expiry = NULL, updated_at = now()
		WHERE id = $1 AND email_verified_at IS NULL`, id); err != nil {
		return fmt.Errorf("claim unverified account: %w", err)
	}
	return nil
}

func (r *authRepository) RevokeSessions(ctx context.Context, id uuid.UUID) error {
	if _, err := r.db.ExecContext(ctx, `UPDATE users SET token_version = token_version + 1 WHERE id = $1`, id); err != nil {
		return fmt.Errorf("revoke sessions: %w", err)
	}
	return nil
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
