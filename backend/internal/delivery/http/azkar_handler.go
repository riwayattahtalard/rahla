package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/domain"
)

type AzkarHandler struct {
	useCase domain.AzkarUseCase
}

func NewAzkarHandler(router fiber.Router, useCase domain.AzkarUseCase) {
	handler := &AzkarHandler{useCase: useCase}

	azkar := router.Group("/azkar")
	azkar.Get("/", handler.GetAzkar)
	azkar.Post("/complete", handler.CompleteAzkar)
	azkar.Post("/favorite", handler.ToggleFavorite)
	azkar.Get("/favorites", handler.GetFavorites)
	azkar.Post("/progress", handler.UpdateProgress)
}

func (h *AzkarHandler) GetAzkar(c *fiber.Ctx) error {
	// In a real app, get user ID from JWT middleware
	// For testing purposes, we'll use a hardcoded user ID if not provided
	userID := "00000000-0000-0000-0000-000000000000" // Default or from context
	
	categories, streak, err := h.useCase.GetAzkar(userID)
	if err != nil {
		return err
	}

	return c.JSON(fiber.Map{
		"categories": categories,
		"streak":     streak,
	})
}

func (h *AzkarHandler) CompleteAzkar(c *fiber.Ctx) error {
	userID := "00000000-0000-0000-0000-000000000000" // Default or from context

	streak, err := h.useCase.CompleteAzkar(userID)
	if err != nil {
		return err
	}

	return c.JSON(streak)
}

func (h *AzkarHandler) ToggleFavorite(c *fiber.Ctx) error {
	userID := "00000000-0000-0000-0000-000000000000"
	
	payload := struct {
		AzkarID string `json:"azkar_id"`
	}{}
	if err := c.BodyParser(&payload); err != nil {
		return err
	}

	isFavorite, err := h.useCase.ToggleFavorite(userID, payload.AzkarID)
	if err != nil {
		return err
	}

	return c.JSON(fiber.Map{
		"is_favorite": isFavorite,
	})
}

func (h *AzkarHandler) GetFavorites(c *fiber.Ctx) error {
	userID := "00000000-0000-0000-0000-000000000000"
	
	favorites, err := h.useCase.GetFavorites(userID)
	if err != nil {
		return err
	}

	return c.JSON(favorites)
}

func (h *AzkarHandler) UpdateProgress(c *fiber.Ctx) error {
	userID := "00000000-0000-0000-0000-000000000000"
	
	payload := struct {
		AzkarID string `json:"azkar_id"`
		Index   int    `json:"index"`
	}{}
	if err := c.BodyParser(&payload); err != nil {
		return err
	}

	err := h.useCase.UpdateProgressIndex(userID, payload.AzkarID, payload.Index)
	if err != nil {
		return err
	}

	return c.SendStatus(fiber.StatusOK)
}
