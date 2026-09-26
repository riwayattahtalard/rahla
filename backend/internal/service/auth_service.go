package service

import (
	"context"
	"github.com/google/uuid"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type AuthService interface {
	Register(ctx context.Context, email, password, fullName string) (*domain.TokenResponse, error)
	Login(ctx context.Context, email, password string) (*domain.TokenResponse, error)
	SocialAuth(ctx context.Context, provider, idToken string) (*domain.TokenResponse, error)
	RequestPasswordReset(ctx context.Context, email string) error
	ResetPassword(ctx context.Context, token, newPassword string) error
	GetProfile(ctx context.Context, userID uuid.UUID) (*domain.User, error)
	UpdateLocation(ctx context.Context, userID uuid.UUID, city, country string) error
	Refresh(ctx context.Context, refreshToken string) (*domain.TokenResponse, error)
	DeleteAccount(ctx context.Context, userID uuid.UUID, password string) error
}
