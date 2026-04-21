package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/domain"
)

type AnalyticsHandler struct {
	useCase domain.AnalyticsUsecase
}

func NewAnalyticsHandler(router fiber.Router, useCase domain.AnalyticsUsecase) {
	handler := &AnalyticsHandler{useCase: useCase}

	// Create a dedicated group for /api/analytics
	analytics := router.Group("/analytics")
	
	// User facing Log endpoint
	analytics.Post("/log", handler.LogEvent)
	
	// Admin facing Stats endpoint
	analytics.Get("/stats", handler.GetStats)
}

func (h *AnalyticsHandler) LogEvent(c *fiber.Ctx) error {
	userID := "00000000-0000-0000-0000-000000000000"

	var payload struct {
		EventType  string                 `json:"event_type"`
		EntityType string                 `json:"entity_type"`
		EntityID   string                 `json:"entity_id"`
		Metadata   map[string]interface{} `json:"metadata"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.useCase.RecordEvent(userID, payload.EventType, payload.EntityType, payload.EntityID, payload.Metadata)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to log event"})
	}

	return c.SendStatus(fiber.StatusOK)
}

func (h *AnalyticsHandler) GetStats(c *fiber.Ctx) error {
	stats, err := h.useCase.GetDashboardData()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch stats"})
	}

	return c.JSON(stats)
}
