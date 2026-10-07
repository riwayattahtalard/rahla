package service

import (
	"context"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/google/uuid"
)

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
}
