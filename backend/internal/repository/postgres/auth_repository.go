package postgres

import (
	"context"
	"database/sql"
	"fmt"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

type authRepository struct {
	db *sqlx.DB
}

func NewAuthRepository(db *sqlx.DB) domain.AuthRepository {
	return &authRepository{db: db}
}

func (r *authRepository) Create(ctx context.Context, user *domain.User) error {
	query := `
		INSERT INTO users (id, email, password_hash, full_name, provider, provider_id, city, country, created_at, updated_at)
		VALUES (:id, :email, :password_hash, :full_name, :provider, :provider_id, :city, :country, :created_at, :updated_at)`
	if _, err := r.db.NamedExecContext(ctx, query, user); err != nil {
		return fmt.Errorf("create user: %w", err)
	}
	return nil
}

func (r *authRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	user := &domain.User{}
	query := `SELECT id, email, password_hash, full_name, provider,
	           COALESCE(provider_id, '') AS provider_id, city, country, is_admin, created_at, updated_at
	           FROM users WHERE id = $1`
	if err := r.db.GetContext(ctx, user, query, id); err != nil {
		if err == sql.ErrNoRows {
			return nil, apperror.NotFound("user not found")
		}
		return nil, fmt.Errorf("get user by id: %w", err)
	}
	return user, nil
}

func (r *authRepository) GetByEmail(ctx context.Context, email string) (*domain.User, error) {
	user := &domain.User{}
	query := `SELECT id, email, password_hash, full_name, provider,
	           COALESCE(provider_id, '') AS provider_id, city, country, is_admin, created_at, updated_at
	           FROM users WHERE email = $1`
	if err := r.db.GetContext(ctx, user, query, email); err != nil {
		if err == sql.ErrNoRows {
			return nil, apperror.NotFound("user not found")
		}
		return nil, fmt.Errorf("get user by email: %w", err)
	}
	return user, nil
}

func (r *authRepository) GetByProvider(ctx context.Context, provider, providerID string) (*domain.User, error) {
	user := &domain.User{}
	query := `SELECT id, email, password_hash, full_name, provider,
	           COALESCE(provider_id, '') AS provider_id, city, country, is_admin, created_at, updated_at
	           FROM users WHERE provider = $1 AND provider_id = $2`
	if err := r.db.GetContext(ctx, user, query, provider, providerID); err != nil {
		if err == sql.ErrNoRows {
			return nil, apperror.NotFound("user not found")
		}
		return nil, fmt.Errorf("get user by provider: %w", err)
	}
	return user, nil
}

func (r *authRepository) GetByResetToken(ctx context.Context, token string) (*domain.User, error) {
	user := &domain.User{}
	query := `SELECT id, email, password_hash, full_name, provider,
	           COALESCE(provider_id, '') AS provider_id, reset_token, reset_expiry,
	           city, country, created_at, updated_at
	           FROM users WHERE reset_token = $1`
	if err := r.db.GetContext(ctx, user, query, token); err != nil {
		if err == sql.ErrNoRows {
			return nil, apperror.NotFound("token not found")
		}
		return nil, fmt.Errorf("get user by reset token: %w", err)
	}
	return user, nil
}

func (r *authRepository) Update(ctx context.Context, user *domain.User) error {
	query := `
		UPDATE users
		SET email = $1, password_hash = $2, full_name = $3,
		    reset_token = $4, reset_expiry = $5, city = $6, country = $7, updated_at = $8
		WHERE id = $9`
	if _, err := r.db.ExecContext(ctx, query,
		user.Email, user.Password, user.FullName,
		user.ResetToken, user.ResetExpiry, user.City, user.Country, user.UpdatedAt, user.ID,
	); err != nil {
		return fmt.Errorf("update user: %w", err)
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
