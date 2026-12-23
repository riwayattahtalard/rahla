package impl

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math/big"
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/googleauth"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/google/uuid"
)

type EmailService interface {
	SendResetToken(to string, token string) error
	SendVerificationCode(to string, code string) error
}

// GoogleVerifier checks a "Sign in with Google" ID token (pkg/googleauth).
type GoogleVerifier interface {
	Verify(ctx context.Context, idToken string) (*googleauth.Identity, error)
}

type authService struct {
	repo      domain.AuthRepository
	jwtConfig authutil.JWTConfig
	emailSvc  EmailService
	google    GoogleVerifier // nil: Google sign-in is off
	// background runs work that must not hold the request (tests run it inline).
	background func(func())
}

// AuthOption turns on optional sign-in methods.
type AuthOption func(*authService)

// WithGoogleSignIn accepts Google ID tokens checked by v.
func WithGoogleSignIn(v GoogleVerifier) AuthOption { return func(a *authService) { a.google = v } }

func NewAuthService(repo domain.AuthRepository, jwtConfig authutil.JWTConfig, emailSvc EmailService, opts ...AuthOption) service.AuthService {
	a := &authService{repo: repo, jwtConfig: jwtConfig, emailSvc: emailSvc, background: func(f func()) { go f() }}
	for _, o := range opts {
		o(a)
	}
	return a
}

const (
	resetCodeTTL = 15 * time.Minute
	// A code allows a few typos, never a brute force: 5 guesses out of a million.
	maxResetAttempts = 5
	// One new code per minute and per account: asking again sooner keeps the
	// pending one (each code would otherwise bring 5 more guesses).
	resetCodeCooldown = time.Minute

	// Email verification: the code waits a day (the email may be read later),
	// same attempts and cooldown as a reset code.
	verifyCodeTTL      = 24 * time.Hour
	maxVerifyAttempts  = 5
	verifyCodeCooldown = time.Minute
)

// dummyHash is compared against when the email is unknown, so a failed login
// takes as long whether or not the account exists.
var dummyHash, _ = authutil.HashPassword("timing-equaliser")

// NormalizeEmail is how emails are stored and looked up.
func NormalizeEmail(email string) string { return strings.ToLower(strings.TrimSpace(email)) }

// resetCodeHash is what the database keeps for a reset code: an HMAC keyed by
// the server secret and bound to the user, so a leaked row reveals nothing.
func (a *authService) resetCodeHash(userID uuid.UUID, code string) string {
	mac := hmac.New(sha256.New, []byte(a.jwtConfig.Secret))
	mac.Write([]byte(userID.String() + ":" + code))
	return hex.EncodeToString(mac.Sum(nil))
}

// verifyCodeHash is the same kind of HMAC for an email verification code,
// kept apart from reset codes so one can never stand for the other.
func (a *authService) verifyCodeHash(userID uuid.UUID, code string) string {
	return a.resetCodeHash(userID, "verify:"+code)
}

// newCode is a random 6-digit code.
func newCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

// refreshGrace: after a renewal, the previous refresh token still works this
// long. A phone whose answer was lost on the network retries with it; past
// that, a used token is treated as stolen and its session closed.
const refreshGrace = 5 * time.Minute

// tokensFor signs the user in on a new device: a session and its first tokens.
func (a *authService) tokensFor(ctx context.Context, user *domain.User) (*domain.TokenResponse, error) {
	sessionID := uuid.New()
	access, refresh, err := authutil.GenerateTokens(user.ID, user.TokenVersion, sessionID, a.jwtConfig)
	if err != nil {
		return nil, apperror.Internal("failed to generate tokens")
	}
	if err := a.repo.CreateSession(ctx, &domain.Session{
		ID:         sessionID,
		UserID:     user.ID,
		DeviceName: service.DeviceName(ctx),
		TokenHash:  authutil.HashToken(refresh),
		ExpiresAt:  time.Now().Add(a.jwtConfig.RefreshExpiry),
	}); err != nil {
		return nil, err
	}
	return &domain.TokenResponse{AccessToken: access, RefreshToken: refresh}, nil
}

func (a *authService) Register(ctx context.Context, email, password, fullName string) (*domain.TokenResponse, error) {
	email = NormalizeEmail(email)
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
		FullName:  strings.TrimSpace(fullName),
		Provider:  "local",
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	if err := a.repo.Create(ctx, user); err != nil {
		if _, ok := apperror.As(err); ok {
			return nil, err
		}
		logger.Error().Err(err).Msg("register: failed to create user")
		return nil, apperror.Internal("failed to create account")
	}
	// The confirmation code goes out without delaying the sign-up; the app can
	// ask for another one.
	a.background(func() {
		if err := a.SendEmailVerification(context.Background(), user.ID); err != nil {
			logger.Error().Err(err).Msg("register: verification email not sent")
		}
	})
	return a.tokensFor(ctx, user)
}

func (a *authService) SendEmailVerification(ctx context.Context, userID uuid.UUID) error {
	user, err := a.repo.GetByID(ctx, userID)
	if err != nil {
		return err
	}
	if user.EmailVerified {
		return nil
	}
	code, err := newCode()
	if err != nil {
		return apperror.Internal("failed to generate code")
	}
	stored, err := a.repo.SetVerifyCode(ctx, userID, a.verifyCodeHash(userID, code), verifyCodeTTL, verifyCodeCooldown)
	if err != nil {
		logger.Error().Err(err).Msg("failed to save verification code")
		return apperror.Internal("failed to send the code")
	}
	if !stored { // verified meanwhile, or a code sent less than a minute ago
		return nil
	}
	if err := a.emailSvc.SendVerificationCode(user.Email, code); err != nil {
		logger.Error().Err(err).Msg("verification email delivery failed")
		return apperror.Internal("failed to send the code")
	}
	return nil
}

func (a *authService) VerifyEmail(ctx context.Context, userID uuid.UUID, code string) error {
	invalid := apperror.BadRequest("invalid or expired code")
	stored, err := a.repo.ClaimVerifyAttempt(ctx, userID, maxVerifyAttempts)
	if err != nil {
		if _, ok := apperror.As(err); ok {
			return invalid
		}
		return err
	}
	if !hmac.Equal([]byte(stored), []byte(a.verifyCodeHash(userID, strings.TrimSpace(code)))) {
		return invalid
	}
	ok, err := a.repo.CompleteEmailVerification(ctx, userID, stored)
	if err != nil {
		logger.Error().Err(err).Msg("failed to mark the email verified")
		return apperror.Internal("failed to verify the email")
	}
	if !ok {
		return invalid
	}
	return nil
}

func (a *authService) Login(ctx context.Context, email, password string) (*domain.TokenResponse, error) {
	user, err := a.repo.GetByEmail(ctx, NormalizeEmail(email))
	if err != nil {
		authutil.CheckPasswordHash(password, dummyHash)
		return nil, apperror.Unauthorized("invalid credentials")
	}
	if !authutil.CheckPasswordHash(password, user.Password) {
		return nil, apperror.Unauthorized("invalid credentials")
	}
	return a.tokensFor(ctx, user)
}

// SocialAuth signs in with a Google ID token: the Google account already
// linked, else the account with the same (Google-verified) address, else a
// new account.
func (a *authService) SocialAuth(ctx context.Context, provider, idToken string) (*domain.TokenResponse, error) {
	if provider != "google" || a.google == nil {
		return nil, apperror.BadRequest("social authentication is not available")
	}
	id, err := a.google.Verify(ctx, idToken)
	if err != nil {
		logger.Debug().Err(err).Msg("google sign-in refused")
		return nil, apperror.Unauthorized("invalid Google sign-in")
	}
	if id.Email == "" || !id.EmailVerified {
		return nil, apperror.Unauthorized("this Google account has no verified email")
	}
	if user, err := a.repo.GetByProvider(ctx, "google", id.Subject); err == nil {
		return a.tokensFor(ctx, user)
	}
	email := NormalizeEmail(id.Email)
	if user, err := a.repo.GetByEmail(ctx, email); err == nil {
		// Google vouches for the address. If the account was never confirmed,
		// it may have been opened in the owner's name: its password goes.
		if !user.EmailVerified {
			if err := a.repo.ClaimUnverifiedAccount(ctx, user.ID); err != nil {
				return nil, apperror.Internal("failed to sign in")
			}
			if user, err = a.repo.GetByID(ctx, user.ID); err != nil {
				return nil, apperror.Internal("failed to sign in")
			}
		}
		return a.tokensFor(ctx, user)
	}
	name := strings.TrimSpace(id.Name)
	if name == "" {
		name = strings.SplitN(email, "@", 2)[0]
	}
	user := &domain.User{
		ID: uuid.New(), Email: email, FullName: name, Provider: "google", ProviderID: id.Subject,
		EmailVerified: true, CreatedAt: time.Now(), UpdatedAt: time.Now(),
	}
	if err := a.repo.Create(ctx, user); err != nil {
		if _, ok := apperror.As(err); ok {
			return nil, err
		}
		logger.Error().Err(err).Msg("google sign-in: failed to create user")
		return nil, apperror.Internal("failed to create account")
	}
	return a.tokensFor(ctx, user)
}

func (a *authService) RequestPasswordReset(ctx context.Context, email string) error {
	email = NormalizeEmail(email)
	user, err := a.repo.GetByEmail(ctx, email)
	if err != nil {
		logger.Debug().Msg("password reset requested for unknown email")
		return nil // intentional: do not leak whether email exists
	}
	// A code sent less than a minute ago is still the one to use.
	if user.ResetToken != nil && user.ResetExpiry != nil && time.Until(*user.ResetExpiry) > resetCodeTTL-resetCodeCooldown {
		return nil
	}

	code, err := newCode()
	if err != nil {
		logger.Error().Err(err).Msg("failed to generate secure token")
		return apperror.Internal("failed to generate reset token")
	}

	if err := a.repo.SetResetCode(ctx, user.ID, a.resetCodeHash(user.ID, code), time.Now().Add(resetCodeTTL)); err != nil {
		logger.Error().Err(err).Msg("failed to save reset token")
		return apperror.Internal("failed to process reset request")
	}

	if err := a.emailSvc.SendResetToken(user.Email, code); err != nil {
		logger.Error().Err(err).Msg("email delivery failed")
		return apperror.Internal("failed to send reset email")
	}
	return nil
}

// ResetPassword checks the code sent to email. Every check uses one of the
// code's attempts first (atomically), so parallel guesses can't exceed them.
// A successful reset signs the account out everywhere.
func (a *authService) ResetPassword(ctx context.Context, email, code, newPassword string) error {
	invalid := apperror.BadRequest("invalid or expired code")
	user, err := a.repo.GetByEmail(ctx, NormalizeEmail(email))
	if err != nil {
		return invalid
	}
	stored, err := a.repo.ClaimResetAttempt(ctx, user.ID, maxResetAttempts)
	if err != nil {
		if _, ok := apperror.As(err); ok {
			return invalid
		}
		return err
	}
	expected := a.resetCodeHash(user.ID, strings.TrimSpace(code))
	if !hmac.Equal([]byte(stored), []byte(expected)) {
		return invalid
	}

	hashedPassword, err := authutil.HashPassword(newPassword)
	if err != nil {
		return apperror.Internal("failed to process password")
	}
	ok, err := a.repo.CompletePasswordReset(ctx, user.ID, stored, hashedPassword)
	if err != nil {
		logger.Error().Err(err).Msg("failed to save new password")
		return apperror.Internal("failed to update password")
	}
	if !ok { // the code was used or replaced in the meantime
		return invalid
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
	user.HasPassword = user.Password != ""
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
	user, err := a.repo.GetByID(ctx, claims.UserID)
	if err != nil {
		if _, ok := apperror.As(err); ok {
			return nil, apperror.Unauthorized("account no longer exists")
		}
		return nil, err // database trouble: not the client's fault, keep its session
	}
	if claims.Version != user.TokenVersion {
		return nil, apperror.Unauthorized("session revoked")
	}
	sessionID := claims.Session()
	if sessionID == uuid.Nil {
		// Issued before sessions existed (7 days at most): the device gets one.
		return a.tokensFor(ctx, user)
	}

	access, refresh, err := authutil.GenerateTokens(user.ID, user.TokenVersion, sessionID, a.jwtConfig)
	if err != nil {
		return nil, apperror.Internal("failed to generate tokens")
	}
	presented, next := authutil.HashToken(refreshToken), authutil.HashToken(refresh)
	expires := time.Now().Add(a.jwtConfig.RefreshExpiry)
	ok, err := a.repo.RotateSession(ctx, user.ID, sessionID, presented, next, expires, service.DeviceName(ctx))
	if err == nil && !ok {
		ok, err = a.repo.RotateSessionAgain(ctx, user.ID, sessionID, presented, next, expires, time.Now().Add(-refreshGrace))
	}
	if err != nil {
		return nil, err
	}
	if !ok {
		// Closed, expired, or an old token used again: someone else may hold a
		// copy of it. The session ends for both.
		if closed, rerr := a.repo.RevokeSession(ctx, user.ID, sessionID); rerr == nil && closed {
			logger.Warn().Str("user_id", user.ID.String()).Str("session_id", sessionID.String()).
				Msg("refresh token reused: session closed")
		}
		return nil, apperror.Unauthorized("session revoked")
	}
	return &domain.TokenResponse{AccessToken: access, RefreshToken: refresh}, nil
}

func (a *authService) Logout(ctx context.Context, refreshToken string) error {
	claims, err := authutil.VerifyToken(refreshToken, a.jwtConfig.Secret)
	if err != nil || !claims.IsRefresh() || claims.Session() == uuid.Nil {
		return nil
	}
	_, err = a.repo.RevokeSession(ctx, claims.UserID, claims.Session())
	return err
}

func (a *authService) ListSessions(ctx context.Context, userID, current uuid.UUID) ([]domain.Session, error) {
	sessions, err := a.repo.ListSessions(ctx, userID)
	if err != nil {
		return nil, err
	}
	for i := range sessions {
		sessions[i].Current = sessions[i].ID == current
	}
	return sessions, nil
}

func (a *authService) RevokeSession(ctx context.Context, userID, sessionID uuid.UUID) error {
	closed, err := a.repo.RevokeSession(ctx, userID, sessionID)
	if err != nil {
		return err
	}
	if !closed {
		return apperror.NotFound("session not found")
	}
	return nil
}

// RevokeSessions signs the user out on every device (their current tokens
// included); the app signs in again afterwards.
func (a *authService) RevokeSessions(ctx context.Context, userID uuid.UUID) error {
	return a.repo.RevokeSessions(ctx, userID)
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
