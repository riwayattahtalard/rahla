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
	// EmailVerified: the user entered the code sent to the address (or signed
	// in with a provider that verified it).
	EmailVerified bool `json:"email_verified" db:"email_verified"`
	// HasPassword: false for an account opened with Google (deleting it then
	// asks for a typed confirmation instead of the password).
	HasPassword bool      `json:"has_password" db:"-"`
	City        string    `json:"city" db:"city"`
	Country     string    `json:"country" db:"country"`
	IsAdmin     bool      `json:"is_admin" db:"is_admin"`
	CreatedAt   time.Time `json:"created_at" db:"created_at"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"`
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
	// SetVerifyCode stores a new email verification code (hashed) unless the
	// email is verified or a code was sent less than `cooldown` ago. Reports
	// whether a new code was stored (and must be sent).
	SetVerifyCode(ctx context.Context, id uuid.UUID, codeHash string, ttl, cooldown time.Duration) (bool, error)
	// ClaimVerifyAttempt atomically uses one attempt on the pending code and
	// returns its hash. NotFound when there is no valid code or no attempt left.
	ClaimVerifyAttempt(ctx context.Context, id uuid.UUID, maxAttempts int) (string, error)
	// CompleteEmailVerification marks the email verified if codeHash is still
	// the pending code. Reports whether it applied.
	CompleteEmailVerification(ctx context.Context, id uuid.UUID, codeHash string) (bool, error)
	// ClaimUnverifiedAccount is for a sign-in with Google on an address whose
	// account was never confirmed: someone may have created it in the owner's
	// name, so its password and sessions are cancelled and the address marked
	// verified. No-op for a verified account.
	ClaimUnverifiedAccount(ctx context.Context, id uuid.UUID) error
	// RevokeSessions raises token_version: every issued token stops working.
	RevokeSessions(ctx context.Context, id uuid.UUID) error
	// Delete removes the user and everything they own. Circles they own pass
	// to their longest-standing member, or are deleted when they have none.
	Delete(ctx context.Context, id uuid.UUID) error
}

// AuthUseCase defines the business logic operations.
