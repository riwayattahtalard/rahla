package service

import (
	"context"
	"strings"
	"unicode"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/google/uuid"
)

type deviceNameKey struct{}

// WithDeviceName carries the name the client gives its device ("Pixel 7 ·
// Android") to the session that a sign-in opens.
func WithDeviceName(ctx context.Context, name string) context.Context {
	return context.WithValue(ctx, deviceNameKey{}, name)
}

// DeviceName is the cleaned device name of the request: no control
// characters, 80 characters at most.
func DeviceName(ctx context.Context) string {
	name, _ := ctx.Value(deviceNameKey{}).(string)
	name = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return ' '
		}
		return r
	}, name)
	name = strings.Join(strings.Fields(name), " ")
	if runes := []rune(name); len(runes) > 80 {
		name = string(runes[:80])
	}
	return name
}

type AuthService interface {
	Register(ctx context.Context, email, password, fullName string) (*domain.TokenResponse, error)
	Login(ctx context.Context, email, password string) (*domain.TokenResponse, error)
	SocialAuth(ctx context.Context, provider, idToken string) (*domain.TokenResponse, error)
	RequestPasswordReset(ctx context.Context, email string) error
	// ResetPassword checks the emailed code and sets the new password.
	ResetPassword(ctx context.Context, email, code, newPassword string) error
	GetProfile(ctx context.Context, userID uuid.UUID) (*domain.User, error)
	UpdateLocation(ctx context.Context, userID uuid.UUID, city, country string) error
	Refresh(ctx context.Context, refreshToken string) (*domain.TokenResponse, error)
	DeleteAccount(ctx context.Context, userID uuid.UUID, password string) error
	// SendEmailVerification emails a new code, unless the email is verified or
	// a code was sent less than a minute ago.
	SendEmailVerification(ctx context.Context, userID uuid.UUID) error
	// VerifyEmail checks the emailed code and marks the email verified.
	VerifyEmail(ctx context.Context, userID uuid.UUID, code string) error
	// RevokeSessions signs the user out on every device.
	RevokeSessions(ctx context.Context, userID uuid.UUID) error
	// Logout closes the session a refresh token belongs to. Never fails for
	// an unknown or expired token: there is nothing left to close.
	Logout(ctx context.Context, refreshToken string) error
	// ListSessions: the user's signed-in devices; current is the session of
	// the request, marked in the list.
	ListSessions(ctx context.Context, userID, current uuid.UUID) ([]domain.Session, error)
	// RevokeSession signs one device out. NotFound when it isn't open.
	RevokeSession(ctx context.Context, userID, sessionID uuid.UUID) error
}
