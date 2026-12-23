package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// Session is one signed-in device. Only a hash of its current refresh token
// is kept.
type Session struct {
	ID           uuid.UUID  `json:"id" db:"id"`
	UserID       uuid.UUID  `json:"-" db:"user_id"`
	DeviceName   string     `json:"device_name" db:"device_name"`
	TokenHash    string     `json:"-" db:"token_hash"`
	PreviousHash *string    `json:"-" db:"previous_hash"`
	RotatedAt    time.Time  `json:"-" db:"rotated_at"`
	CreatedAt    time.Time  `json:"created_at" db:"created_at"`
	LastUsedAt   time.Time  `json:"last_used_at" db:"last_used_at"`
	ExpiresAt    time.Time  `json:"-" db:"expires_at"`
	RevokedAt    *time.Time `json:"-" db:"revoked_at"`
	// Current: the session of the request that lists them.
	Current bool `json:"current" db:"-"`
}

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
	// Every session of the user is closed too.
	RevokeSessions(ctx context.Context, id uuid.UUID) error

	// Signed-in devices (auth_sessions). CreateSession also forgets the
	// user's sessions that ended more than a month ago.
	CreateSession(ctx context.Context, s *Session) error
	// GetSession: NotFound when it doesn't exist.
	GetSession(ctx context.Context, id uuid.UUID) (*Session, error)
	// RotateSession swaps the refresh token of an open session, if oldHash is
	// its current one, and names it deviceName if it had no name. Reports
	// whether it applied.
	RotateSession(ctx context.Context, userID, id uuid.UUID, oldHash, newHash string, expires time.Time, deviceName string) (bool, error)
	// RotateSessionAgain accepts the session's previous refresh token once
	// more if it was replaced after since (the client lost the answer).
	RotateSessionAgain(ctx context.Context, userID, id uuid.UUID, previousHash, newHash string, expires, since time.Time) (bool, error)
	// RevokeSession closes one session of the user. Reports whether it was open.
	RevokeSession(ctx context.Context, userID, id uuid.UUID) (bool, error)
	// ListSessions: the user's open sessions, most recently used first.
	ListSessions(ctx context.Context, userID uuid.UUID) ([]Session, error)
	// Delete removes the user and everything they own. Circles they own pass
	// to their longest-standing member, or are deleted when they have none.
	Delete(ctx context.Context, id uuid.UUID) error
}

// AuthUseCase defines the business logic operations.
