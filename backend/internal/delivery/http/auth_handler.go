package http

import (
	"context"
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	appvalidator "github.com/SafraouOussema/quarn-backend/internal/common/validator"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

type AuthHandler struct {
	service   service.AuthService
	jwtSecret string
}

// NewAuthHandler registers the /auth routes. perMinute builds a per-IP rate
// limiter; each sensitive endpoint gets its own budget, so a burst of logins
// can't block session renewal (and the reverse).
func NewAuthHandler(router fiber.Router, service service.AuthService, jwtSecret string, perMinute func(int) fiber.Handler) {
	handler := &AuthHandler{service: service, jwtSecret: jwtSecret}

	auth := router.Group("/auth")
	auth.Post("/register", perMinute(10), handler.Register)
	auth.Post("/login", perMinute(10), handler.Login)
	auth.Post("/forgot-password", perMinute(5), handler.ForgotPassword)
	auth.Post("/reset-password", perMinute(10), handler.ResetPassword)
	auth.Post("/refresh", perMinute(30), handler.Refresh)
	auth.Post("/social", perMinute(10), handler.SocialAuth)
	auth.Post("/logout", perMinute(30), handler.Logout)

	protected := auth.Group("/", JWTMiddleware(jwtSecret))
	protected.Get("/profile", handler.GetProfile)
	protected.Post("/location", handler.UpdateLocation)
	protected.Delete("/account", perMinute(10), handler.DeleteAccount)
	protected.Post("/sessions/revoke", perMinute(10), handler.RevokeSessions)
	protected.Get("/sessions", handler.ListSessions)
	protected.Delete("/sessions/:id", perMinute(30), handler.RevokeSession)
	protected.Post("/email/send-code", perMinute(5), handler.SendEmailVerification)
	protected.Post("/email/verify", perMinute(10), handler.VerifyEmail)
}

// SendEmailVerification: POST /auth/email/send-code (a new code, at most one a minute).
func (h *AuthHandler) SendEmailVerification(c *fiber.Ctx) error {
	userID, err := currentUserID(c)
	if err != nil {
		return err
	}
	if err := h.service.SendEmailVerification(c.Context(), userID); err != nil {
		return err
	}
	return c.JSON(fiber.Map{"message": "if your email isn't verified yet, a code is on its way"})
}

// VerifyEmail: POST /auth/email/verify {"code": "123456"}.
func (h *AuthHandler) VerifyEmail(c *fiber.Ctx) error {
	userID, err := currentUserID(c)
	if err != nil {
		return err
	}
	var body struct {
		Code string `json:"code"`
	}
	if err := c.BodyParser(&body); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.VerifyEmail(c.Context(), userID, body.Code); err != nil {
		return err
	}
	return c.JSON(fiber.Map{"email_verified": true})
}

// currentUserID is the signed-in user, as a UUID.
func currentUserID(c *fiber.Ctx) (uuid.UUID, error) {
	idStr, err := GetUserID(c)
	if err != nil {
		return uuid.Nil, apperror.Unauthorized("unauthorized")
	}
	id, err := uuid.Parse(idStr)
	if err != nil {
		return uuid.Nil, apperror.Unauthorized("invalid user id")
	}
	return id, nil
}

type registerRequest struct {
	Email    string `json:"email"     validate:"required,email"`
	Password string `json:"password"  validate:"required,min=8"`
	FullName string `json:"full_name" validate:"required,min=2"`
	// DeviceName names the session this sign-in opens ("Pixel 7 · Android").
	DeviceName string `json:"device_name"`
}

func (h *AuthHandler) Register(c *fiber.Ctx) error {
	var req registerRequest
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	req.Email = strings.TrimSpace(req.Email) // autofill often adds a space
	if err := appvalidator.Struct(&req); err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	res, err := h.service.Register(service.WithDeviceName(ctx, req.DeviceName), req.Email, req.Password, req.FullName)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(res)
}

type loginRequest struct {
	Email      string `json:"email"    validate:"required,email"`
	Password   string `json:"password" validate:"required"`
	DeviceName string `json:"device_name"`
}

func (h *AuthHandler) Login(c *fiber.Ctx) error {
	var req loginRequest
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	req.Email = strings.TrimSpace(req.Email) // autofill often adds a space
	if err := appvalidator.Struct(&req); err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	res, err := h.service.Login(service.WithDeviceName(ctx, req.DeviceName), req.Email, req.Password)
	if err != nil {
		return err
	}
	return c.JSON(res)
}

type socialRequest struct {
	Provider   string `json:"provider" validate:"required"`
	IDToken    string `json:"id_token" validate:"required"`
	DeviceName string `json:"device_name"`
}

func (h *AuthHandler) SocialAuth(c *fiber.Ctx) error {
	var req socialRequest
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := appvalidator.Struct(&req); err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	res, err := h.service.SocialAuth(service.WithDeviceName(ctx, req.DeviceName), req.Provider, req.IDToken)
	if err != nil {
		return err
	}
	return c.JSON(res)
}

type forgotPasswordRequest struct {
	Email string `json:"email" validate:"required,email"`
}

func (h *AuthHandler) ForgotPassword(c *fiber.Ctx) error {
	var req forgotPasswordRequest
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	req.Email = strings.TrimSpace(req.Email) // autofill often adds a space
	if err := appvalidator.Struct(&req); err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Always return 200 to prevent email enumeration; failures are only logged.
	if err := h.service.RequestPasswordReset(ctx, req.Email); err != nil {
		logger.Warn().Err(err).Msg("password reset request failed")
	}
	return c.Status(fiber.StatusOK).JSON(fiber.Map{"message": "if this email exists, a reset code was sent"})
}

type resetPasswordRequest struct {
	Email       string `json:"email"        validate:"required,email"`
	Token       string `json:"token"        validate:"required,len=6,numeric"`
	NewPassword string `json:"new_password" validate:"required,min=8"`
}

func (h *AuthHandler) ResetPassword(c *fiber.Ctx) error {
	var req resetPasswordRequest
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	req.Email = strings.TrimSpace(req.Email) // autofill often adds a space
	if err := appvalidator.Struct(&req); err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := h.service.ResetPassword(ctx, req.Email, req.Token, req.NewPassword); err != nil {
		return err
	}
	return c.JSON(fiber.Map{"message": "password has been reset successfully"})
}

func (h *AuthHandler) GetProfile(c *fiber.Ctx) error {
	userIDStr, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		return apperror.Unauthorized("invalid user id")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	user, err := h.service.GetProfile(ctx, userID)
	if err != nil {
		logger.Error().Err(err).Msg("GetProfile failed")
		return err
	}
	return c.JSON(user)
}

type updateLocationRequest struct {
	City    string `json:"city"    validate:"required"`
	Country string `json:"country" validate:"required"`
}

func (h *AuthHandler) UpdateLocation(c *fiber.Ctx) error {
	userIDStr, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		return apperror.Unauthorized("invalid user id")
	}

	var req updateLocationRequest
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := appvalidator.Struct(&req); err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := h.service.UpdateLocation(ctx, userID, req.City, req.Country); err != nil {
		logger.Error().Err(err).Msg("UpdateLocation failed")
		return err
	}
	return c.JSON(fiber.Map{"message": "location updated successfully"})
}

// POST /api/auth/refresh  { "refresh_token": "..." }
func (h *AuthHandler) Refresh(c *fiber.Ctx) error {
	var req struct {
		RefreshToken string `json:"refresh_token"`
		// Names the session a token from before sessions gets on renewal.
		DeviceName string `json:"device_name"`
	}
	if err := c.BodyParser(&req); err != nil || req.RefreshToken == "" {
		return apperror.BadRequest("refresh_token is required")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	res, err := h.service.Refresh(service.WithDeviceName(ctx, req.DeviceName), req.RefreshToken)
	if err != nil {
		return err
	}
	return c.JSON(res)
}

// DELETE /api/auth/account  { "password": "..." }
func (h *AuthHandler) DeleteAccount(c *fiber.Ctx) error {
	userIDStr, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		return apperror.Unauthorized("invalid user id")
	}
	var req struct {
		Password string `json:"password"`
	}
	if len(c.Body()) > 0 {
		if err := c.BodyParser(&req); err != nil {
			return apperror.BadRequest("invalid request body")
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := h.service.DeleteAccount(ctx, userID, req.Password); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// POST /api/auth/sessions/revoke — signs the account out on every device.
func (h *AuthHandler) RevokeSessions(c *fiber.Ctx) error {
	userID, err := currentUserUUID(c)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := h.service.RevokeSessions(ctx, userID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// POST /api/auth/logout  { "refresh_token": "..." } — signs this device out.
// Always 204: an unknown or expired token has no session left to close.
func (h *AuthHandler) Logout(c *fiber.Ctx) error {
	var req struct {
		RefreshToken string `json:"refresh_token"`
	}
	if err := c.BodyParser(&req); err != nil || req.RefreshToken == "" {
		return apperror.BadRequest("refresh_token is required")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := h.service.Logout(ctx, req.RefreshToken); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// GET /api/auth/sessions — the signed-in devices, this one marked "current".
func (h *AuthHandler) ListSessions(c *fiber.Ctx) error {
	userID, err := currentUserUUID(c)
	if err != nil {
		return err
	}
	current, _ := c.Locals("sessionID").(uuid.UUID)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	sessions, err := h.service.ListSessions(ctx, userID, current)
	if err != nil {
		return err
	}
	return c.JSON(sessions)
}

// DELETE /api/auth/sessions/:id — signs one device out. Its access token
// still works until it expires (an hour at most); renewing it fails.
func (h *AuthHandler) RevokeSession(c *fiber.Ctx) error {
	userID, err := currentUserUUID(c)
	if err != nil {
		return err
	}
	sessionID, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return apperror.BadRequest("invalid session id")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := h.service.RevokeSession(ctx, userID, sessionID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}
