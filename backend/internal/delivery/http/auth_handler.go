package http

import (
	"context"
	"log"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/username/quarn-backend/internal/domain"
)

type AuthHandler struct {
	useCase   domain.AuthUseCase
	jwtSecret string
}

func NewAuthHandler(router fiber.Router, useCase domain.AuthUseCase, jwtSecret string, rateLimiter fiber.Handler) {
	handler := &AuthHandler{
		useCase:   useCase,
		jwtSecret: jwtSecret,
	}

	auth := router.Group("/auth")
	auth.Post("/register", rateLimiter, handler.Register)
	auth.Post("/login", rateLimiter, handler.Login)
	auth.Post("/forgot-password", rateLimiter, handler.ForgotPassword)
	auth.Post("/reset-password", rateLimiter, handler.ResetPassword)
	// Social auth endpoint is disabled until properly implemented
	// auth.Post("/social", handler.SocialAuth)

	// Protected routes
	protected := auth.Group("/", JWTMiddleware(jwtSecret))
	protected.Get("/profile", handler.GetProfile)
	protected.Post("/location", handler.UpdateLocation)
}

type registerRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	FullName string `json:"full_name"`
}

func (h *AuthHandler) Register(c *fiber.Ctx) error {
	var req registerRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{"error": "invalid request body"})
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	res, err := h.useCase.Register(ctx, req.Email, req.Password, req.FullName)
	if err != nil {
		log.Printf("[ERROR] Register failed for %s: %v", req.Email, err)
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": err.Error()})
	}

	return c.Status(fiber.StatusCreated).JSON(res)
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (h *AuthHandler) Login(c *fiber.Ctx) error {
	var req loginRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{"error": "invalid request body"})
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	res, err := h.useCase.Login(ctx, req.Email, req.Password)
	if err != nil {
		log.Printf("[ERROR] Login failed for %s: %v", req.Email, err)
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "invalid credentials"})
	}

	return c.JSON(res)
}

type socialRequest struct {
	Provider string `json:"provider"`
	IDToken  string `json:"id_token"`
}

func (h *AuthHandler) SocialAuth(c *fiber.Ctx) error {
	var req socialRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{"error": "invalid request body"})
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	res, err := h.useCase.SocialAuth(ctx, req.Provider, req.IDToken)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(res)
}

func (h *AuthHandler) ForgotPassword(c *fiber.Ctx) error {
	var req struct {
		Email string `json:"email"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{"error": "invalid request body"})
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := h.useCase.RequestPasswordReset(ctx, req.Email); err != nil {
		// We return 200 even if error to prevent user enumeration
		return c.SendStatus(fiber.StatusOK)
	}

	return c.Status(fiber.StatusOK).JSON(fiber.Map{"message": "reset email sent"})
}

func (h *AuthHandler) ResetPassword(c *fiber.Ctx) error {
	var req struct {
		Token       string `json:"token"`
		NewPassword string `json:"new_password"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{"error": "invalid request body"})
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := h.useCase.ResetPassword(ctx, req.Token, req.NewPassword); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "password has been reset successfully"})
}

func (h *AuthHandler) GetProfile(c *fiber.Ctx) error {
	userIDStr, err := GetUserID(c)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "unauthorized"})
	}
	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "invalid user id"})
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	user, err := h.useCase.GetProfile(ctx, userID)
	if err != nil {
		log.Printf("[ERROR] GetProfile failed: %v", err)
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "user not found"})
	}

	return c.JSON(user)
}

func (h *AuthHandler) UpdateLocation(c *fiber.Ctx) error {
	userIDStr, err := GetUserID(c)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "unauthorized"})
	}
	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "invalid user id"})
	}

	var req struct {
		City    string `json:"city"`
		Country string `json:"country"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{"error": "invalid request body"})
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := h.useCase.UpdateLocation(ctx, userID, req.City, req.Country); err != nil {
		log.Printf("[ERROR] UpdateLocation failed: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "location updated successfully"})
}
