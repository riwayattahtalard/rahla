package impl

import (
	"context"
	"crypto/rand"
	"fmt"
	"math/big"
	"time"

	"github.com/google/uuid"
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type EmailService interface {
	SendResetToken(to string, token string) error
}

type authService struct {
	repo      domain.AuthRepository
	jwtConfig authutil.JWTConfig
	emailSvc  EmailService
}

func NewAuthService(repo domain.AuthRepository, jwtConfig authutil.JWTConfig, emailSvc EmailService) service.AuthService {
	return &authService{repo: repo, jwtConfig: jwtConfig, emailSvc: emailSvc}
}

func (a *authService) Register(ctx context.Context, email, password, fullName string) (*domain.TokenResponse, error) {
	existing, _ := a.repo.GetByEmail(ctx, email)
	if existing != nil {
		return nil, apperror.Conflict("an account with this email already exists")
	}

	hashedPassword, err := authutil.HashPassword(password)
	if err != nil {
		return nil, apperror.Internal("failed to process password")
	}

	user := &domain.User{
		ID:        uuid.New(),
		Email:     email,
		Password:  hashedPassword,
		FullName:  fullName,
		Provider:  "local",
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	if err := a.repo.Create(ctx, user); err != nil {
		logger.Error().Err(err).Str("email", email).Msg("register: failed to create user")
		return nil, apperror.Internal("failed to create account")
	}

	access, refresh, err := authutil.GenerateTokens(user.ID, a.jwtConfig)
	if err != nil {
		return nil, apperror.Internal("failed to generate tokens")
	}

	return &domain.TokenResponse{AccessToken: access, RefreshToken: refresh}, nil
}

func (a *authService) Login(ctx context.Context, email, password string) (*domain.TokenResponse, error) {
	user, err := a.repo.GetByEmail(ctx, email)
	if err != nil {
		return nil, apperror.Unauthorized("invalid credentials")
	}

	if !authutil.CheckPasswordHash(password, user.Password) {
		return nil, apperror.Unauthorized("invalid credentials")
	}

	access, refresh, err := authutil.GenerateTokens(user.ID, a.jwtConfig)
	if err != nil {
		return nil, apperror.Internal("failed to generate tokens")
	}

	return &domain.TokenResponse{AccessToken: access, RefreshToken: refresh}, nil
}

func (a *authService) SocialAuth(ctx context.Context, provider, idToken string) (*domain.TokenResponse, error) {
	return nil, apperror.BadRequest("social authentication is not available")
}

func (a *authService) RequestPasswordReset(ctx context.Context, email string) error {
	user, err := a.repo.GetByEmail(ctx, email)
	if err != nil {
		logger.Debug().Msg("password reset requested for unknown email")
		return nil // intentional: do not leak whether email exists
	}

	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		logger.Error().Err(err).Msg("failed to generate secure token")
		return apperror.Internal("failed to generate reset token")
	}
	token := fmt.Sprintf("%06d", n.Int64())
	expiry := time.Now().Add(15 * time.Minute)

	user.ResetToken = &token
	user.ResetExpiry = &expiry

	if err := a.repo.Update(ctx, user); err != nil {
		logger.Error().Err(err).Msg("failed to save reset token")
		return apperror.Internal("failed to process reset request")
	}

	if err := a.emailSvc.SendResetToken(email, token); err != nil {
		logger.Error().Err(err).Msg("email delivery failed")
		return apperror.Internal("failed to send reset email")
	}
	return nil
}

func (a *authService) ResetPassword(ctx context.Context, token, newPassword string) error {
	user, err := a.repo.GetByResetToken(ctx, token)
	if err != nil {
		return apperror.BadRequest("invalid or expired token")
	}

	if user.ResetExpiry == nil || time.Now().After(*user.ResetExpiry) {
		return apperror.BadRequest("reset token has expired")
	}

	hashedPassword, err := authutil.HashPassword(newPassword)
	if err != nil {
		return apperror.Internal("failed to process password")
	}

	user.Password = hashedPassword
	user.ResetToken = nil
	user.ResetExpiry = nil
	user.UpdatedAt = time.Now()

	if err := a.repo.Update(ctx, user); err != nil {
		logger.Error().Err(err).Msg("failed to save new password")
		return apperror.Internal("failed to update password")
	}
	return nil
}

func (a *authService) GetProfile(ctx context.Context, userID uuid.UUID) (*domain.User, error) {
	user, err := a.repo.GetByID(ctx, userID)
	if err != nil {
		if _, ok := apperror.As(err); ok {
			return nil, err
		}
		return nil, apperror.NotFound("user not found")
	}
	return user, nil
}

func (a *authService) UpdateLocation(ctx context.Context, userID uuid.UUID, city, country string) error {
	user, err := a.repo.GetByID(ctx, userID)
	if err != nil {
		return err
	}
	user.City = city
	user.Country = country
	user.UpdatedAt = time.Now()
	return a.repo.Update(ctx, user)
}

// Refresh exchanges a valid refresh token for a new token pair (rotation).
// The user must still exist, so a deleted account can't keep a session alive.
func (a *authService) Refresh(ctx context.Context, refreshToken string) (*domain.TokenResponse, error) {
	claims, err := authutil.VerifyToken(refreshToken, a.jwtConfig.Secret)
	if err != nil || !claims.IsRefresh() {
		return nil, apperror.Unauthorized("invalid or expired refresh token")
	}
	if _, err := a.repo.GetByID(ctx, claims.UserID); err != nil {
		return nil, apperror.Unauthorized("account no longer exists")
	}
	access, refresh, err := authutil.GenerateTokens(claims.UserID, a.jwtConfig)
	if err != nil {
		return nil, apperror.Internal("failed to generate tokens")
	}
	return &domain.TokenResponse{AccessToken: access, RefreshToken: refresh}, nil
}

// DeleteAccount permanently removes the user and their data. Accounts with a
// password must confirm it, so a stolen/unlocked phone isn't enough.
func (a *authService) DeleteAccount(ctx context.Context, userID uuid.UUID, password string) error {
	user, err := a.repo.GetByID(ctx, userID)
	if err != nil {
		return err
	}
	if user.Password != "" && !authutil.CheckPasswordHash(password, user.Password) {
		return apperror.Unauthorized("password is incorrect")
	}
	if err := a.repo.Delete(ctx, userID); err != nil {
		logger.Error().Err(err).Msg("account deletion failed")
		return apperror.Internal("could not delete account")
	}
	logger.Info().Str("user_id", userID.String()).Msg("account deleted")
	return nil
}
