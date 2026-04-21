package usecase

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/username/quarn-backend/internal/domain"
	"github.com/username/quarn-backend/internal/pkg/authutil"
)

type EmailService interface {
	SendResetToken(to string, token string) error
}

type authUseCase struct {
	repo       domain.AuthRepository
	jwtConfig  authutil.JWTConfig
	emailSvc   EmailService
}

func NewAuthUseCase(repo domain.AuthRepository, jwtConfig authutil.JWTConfig, emailSvc EmailService) domain.AuthUseCase {
	return &authUseCase{
		repo:      repo,
		jwtConfig: jwtConfig,
		emailSvc:  emailSvc,
	}
}

func (a *authUseCase) Register(ctx context.Context, email, password, fullName string) (*domain.TokenResponse, error) {
	// 1. Check if user exists
	existing, _ := a.repo.GetByEmail(ctx, email)
	if existing != nil {
		return nil, errors.New("user already exists")
	}

	// 2. Hash password
	hashedPassword, err := authutil.HashPassword(password)
	if err != nil {
		return nil, err
	}

	// 3. Create user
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
		return nil, err
	}

	// 4. Generate Tokens
	access, refresh, err := authutil.GenerateTokens(user.ID, a.jwtConfig)
	if err != nil {
		return nil, err
	}

	return &domain.TokenResponse{
		AccessToken:  access,
		RefreshToken: refresh,
	}, nil
}

func (a *authUseCase) Login(ctx context.Context, email, password string) (*domain.TokenResponse, error) {
	user, err := a.repo.GetByEmail(ctx, email)
	if err != nil {
		return nil, errors.New("invalid credentials")
	}

	if !authutil.CheckPasswordHash(password, user.Password) {
		return nil, errors.New("invalid credentials")
	}

	access, refresh, err := authutil.GenerateTokens(user.ID, a.jwtConfig)
	if err != nil {
		return nil, err
	}

	return &domain.TokenResponse{
		AccessToken:  access,
		RefreshToken: refresh,
	}, nil
}

func (a *authUseCase) SocialAuth(ctx context.Context, provider, idToken string) (*domain.TokenResponse, error) {
	// TODO: Implement external API calls to Google/Apple to verify idToken
	// For this prototype, we'll simulate a successful verification
	
	email := "social_user@example.com" // Extracted from token
	providerID := "sub_12345"         // Extracted from token
	fullName := "Social User"

	user, err := a.repo.GetByProvider(ctx, provider, providerID)
	if err != nil {
		// Create new social user if not found
		user = &domain.User{
			ID:         uuid.New(),
			Email:      email,
			FullName:   fullName,
			Provider:   provider,
			ProviderID: providerID,
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		}
		if err := a.repo.Create(ctx, user); err != nil {
			return nil, err
		}
	}

	access, refresh, err := authutil.GenerateTokens(user.ID, a.jwtConfig)
	if err != nil {
		return nil, err
	}

	return &domain.TokenResponse{
		AccessToken:  access,
		RefreshToken: refresh,
	}, nil
}

func (a *authUseCase) RequestPasswordReset(ctx context.Context, email string) error {
	user, err := a.repo.GetByEmail(ctx, email)
	if err != nil {
		log.Printf("[DEBUG] Password reset requested for UNKNOWN email: %s", email)
		return nil // Avoid leaking email existence
	}

	log.Printf("[DEBUG] Generating reset token for user: %s", email)

	// Generate a 6-digit token for easier mobile entry
	token := fmt.Sprintf("%06d", uuid.New().ID()%1000000)
	expiry := time.Now().Add(1 * time.Hour)

	user.ResetToken = &token
	user.ResetExpiry = &expiry

	if err := a.repo.Update(ctx, user); err != nil {
		log.Printf("[ERROR] Failed to update user with reset token: %v", err)
		return err
	}

	log.Printf("[DEBUG] Sending email to %s with token %s", email, token)
	err = a.emailSvc.SendResetToken(email, token)
	if err != nil {
		log.Printf("[ERROR] Email delivery failed: %v", err)
	}
	return err
}

func (a *authUseCase) ResetPassword(ctx context.Context, token, newPassword string) error {
	user, err := a.repo.GetByResetToken(ctx, token)
	if err != nil {
		return errors.New("invalid or expired token")
	}

	if user.ResetExpiry == nil || time.Now().After(*user.ResetExpiry) {
		return errors.New("token has expired")
	}

	hashedPassword, err := authutil.HashPassword(newPassword)
	if err != nil {
		return err
	}

	user.Password = hashedPassword
	user.ResetToken = nil
	user.ResetExpiry = nil
	user.UpdatedAt = time.Now()

	return a.repo.Update(ctx, user)
}

func (a *authUseCase) GetProfile(ctx context.Context, userID uuid.UUID) (*domain.User, error) {
	return a.repo.GetByID(ctx, userID)
}

func (a *authUseCase) UpdateLocation(ctx context.Context, userID uuid.UUID, city, country string) error {
	user, err := a.repo.GetByID(ctx, userID)
	if err != nil {
		return err
	}

	user.City = city
	user.Country = country
	user.UpdatedAt = time.Now()

	return a.repo.Update(ctx, user)
}
