package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// User represents the core user entity.
type User struct {
	ID         uuid.UUID `json:"id" db:"id"`
	Email      string    `json:"email" db:"email"`
	Password   string    `json:"-" db:"password_hash"` // Hashed password
	FullName   string    `json:"full_name" db:"full_name"`
	AvatarURL  string    `json:"avatar_url" db:"avatar_url"`
	Provider   string    `json:"provider" db:"provider"`       // "local", "google", "apple"
	ProviderID string    `json:"provider_id" db:"provider_id"` // OAuth2 ID
	// ResetToken holds the HMAC of the pending reset code, never the code.
	ResetToken    *string    `json:"-" db:"reset_token"`
	ResetExpiry   *time.Time `json:"-" db:"reset_expiry"`
	ResetAttempts int        `json:"-" db:"reset_attempts"`
	TokenVersion  int        `json:"-" db:"token_version"`
	City          string     `json:"city" db:"city"`
	Country       string     `json:"country" db:"country"`
	IsAdmin       bool       `json:"is_admin" db:"is_admin"`
	CreatedAt     time.Time  `json:"created_at" db:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at" db:"updated_at"`
}

// TokenResponse represents the JWT tokens sent to the client.
type TokenResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
}

// AuthRepository defines the interface for persistence operations.
type AuthRepository interface {
	Create(ctx context.Context, user *User) error
	GetByID(ctx context.Context, id uuid.UUID) (*User, error)
	GetByEmail(ctx context.Context, email string) (*User, error)
	GetByProvider(ctx context.Context, provider, providerID string) (*User, error)
	Update(ctx context.Context, user *User) error
	// SetResetCode stores a new reset code (hashed) and clears the attempt count.
	SetResetCode(ctx context.Context, id uuid.UUID, codeHash string, expiry time.Time) error
	// ClaimResetAttempt atomically uses one attempt on the pending reset code and
	// returns its hash. NotFound when there is no valid code or no attempt left.
	ClaimResetAttempt(ctx context.Context, id uuid.UUID, maxAttempts int) (string, error)
	// CompletePasswordReset sets the password if codeHash is still the pending
	// code, clears it and revokes every session. Reports whether it applied.
	CompletePasswordReset(ctx context.Context, id uuid.UUID, codeHash, passwordHash string) (bool, error)
	// RevokeSessions raises token_version: every issued token stops working.
	RevokeSessions(ctx context.Context, id uuid.UUID) error
	// Delete removes the user and everything they own. Circles they own pass
	// to their longest-standing member, or are deleted when they have none.
	Delete(ctx context.Context, id uuid.UUID) error
}

// AuthUseCase defines the business logic operations.
