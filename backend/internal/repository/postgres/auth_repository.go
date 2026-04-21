package postgres

import (
	"context"
	"database/sql"
	"fmt"

	"github.com/google/uuid"
	"github.com/username/quarn-backend/internal/domain"
)

type authRepository struct {
	db *sql.DB
}

func NewAuthRepository(db *sql.DB) domain.AuthRepository {
	return &authRepository{db: db}
}

func (r *authRepository) Create(ctx context.Context, user *domain.User) error {
	query := `
		INSERT INTO users (id, email, password_hash, full_name, provider, provider_id, city, country, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
	`
	_, err := r.db.ExecContext(ctx, query,
		user.ID, user.Email, user.Password, user.FullName,
		user.Provider, user.ProviderID, user.City, user.Country, user.CreatedAt, user.UpdatedAt,
	)
	if err != nil {
		return fmt.Errorf("could not create user: %w", err)
	}
	return nil
}

func (r *authRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	user := &domain.User{}
	query := `SELECT id, email, password_hash, full_name, provider, COALESCE(provider_id, ''), city, country, created_at, updated_at FROM users WHERE id = $1`
	err := r.db.QueryRowContext(ctx, query, id).Scan(
		&user.ID, &user.Email, &user.Password, &user.FullName,
		&user.Provider, &user.ProviderID, &user.City, &user.Country, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	return user, nil
}

func (r *authRepository) GetByEmail(ctx context.Context, email string) (*domain.User, error) {
	user := &domain.User{}
	query := `SELECT id, email, password_hash, full_name, provider, COALESCE(provider_id, ''), city, country, created_at, updated_at FROM users WHERE email = $1`
	err := r.db.QueryRowContext(ctx, query, email).Scan(
		&user.ID, &user.Email, &user.Password, &user.FullName,
		&user.Provider, &user.ProviderID, &user.City, &user.Country, &user.CreatedAt, &user.UpdatedAt,
	)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("user not found")
	}
	if err != nil {
		return nil, err
	}
	return user, nil
}

func (r *authRepository) GetByProvider(ctx context.Context, provider, providerID string) (*domain.User, error) {
	user := &domain.User{}
	query := `SELECT id, email, password_hash, full_name, provider, COALESCE(provider_id, ''), city, country, created_at, updated_at FROM users WHERE provider = $1 AND provider_id = $2`
	err := r.db.QueryRowContext(ctx, query, provider, providerID).Scan(
		&user.ID, &user.Email, &user.Password, &user.FullName,
		&user.Provider, &user.ProviderID, &user.City, &user.Country, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	return user, nil
}

func (r *authRepository) GetByResetToken(ctx context.Context, token string) (*domain.User, error) {
	user := &domain.User{}
	query := `SELECT id, email, password_hash, full_name, provider, COALESCE(provider_id, ''), reset_token, reset_expiry, city, country, created_at, updated_at FROM users WHERE reset_token = $1`
	err := r.db.QueryRowContext(ctx, query, token).Scan(
		&user.ID, &user.Email, &user.Password, &user.FullName,
		&user.Provider, &user.ProviderID, &user.ResetToken, &user.ResetExpiry, &user.City, &user.Country, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	return user, nil
}

func (r *authRepository) Update(ctx context.Context, user *domain.User) error {
	query := `
		UPDATE users 
		SET email = $1, password_hash = $2, full_name = $3, reset_token = $4, reset_expiry = $5, city = $6, country = $7, updated_at = $8
		WHERE id = $9
	`
	_, err := r.db.ExecContext(ctx, query,
		user.Email, user.Password, user.FullName,
		user.ResetToken, user.ResetExpiry, user.City, user.Country, user.UpdatedAt, user.ID,
	)
	return err
}
