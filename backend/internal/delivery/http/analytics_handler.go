package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type AnalyticsHandler struct {
	service service.AnalyticsService
}

func NewAnalyticsHandler(router fiber.Router, service service.AnalyticsService) {
	handler := &AnalyticsHandler{service: service}

	// Create a dedicated group for /api/analytics
	analytics := router.Group("/analytics")
	
	// User facing Log endpoint
	analytics.Post("/log", handler.LogEvent)
	
	// Admin facing Stats endpoint
	analytics.Get("/stats", handler.GetStats)

	// User facing Journey endpoint
	analytics.Get("/journey", handler.GetUserJourney)
	analytics.Get("/journey/:userID", handler.GetPublicJourney)
	analytics.Post("/privacy", handler.TogglePrivacy)
	analytics.Get("/recap/:month", handler.GetMonthlyRecap)
	analytics.Get("/audio", handler.GetAudioStats)
}





func (h *AnalyticsHandler) LogEvent(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)

	var payload struct {
		EventType  string                 `json:"event_type"`
		EntityType string                 `json:"entity_type"`
		EntityID   string                 `json:"entity_id"`
		Metadata   map[string]interface{} `json:"metadata"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.service.RecordEvent(userID, payload.EventType, payload.EntityType, payload.EntityID, payload.Metadata)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to log event"})
	}

	return c.SendStatus(fiber.StatusOK)
}

func (h *AnalyticsHandler) GetUserJourney(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)

	journey, err := h.service.GetUserJourney(userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch journey data"})
	}

	return c.JSON(journey)
}
func (h *AnalyticsHandler) GetStats(c *fiber.Ctx) error {
	stats, err := h.service.GetDashboardData()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch stats"})
	}

	return c.JSON(stats)
}
func (h *AnalyticsHandler) GetPublicJourney(c *fiber.Ctx) error {
	targetID := c.Params("userID")
	journey, err := h.service.GetPublicJourney(targetID)
	if err != nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(journey)
}

func (h *AnalyticsHandler) TogglePrivacy(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)
	var payload struct {
		Public bool `json:"public"`
	}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.service.UpdatePrivacy(userID, payload.Public)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to update privacy"})
	}
	return c.SendStatus(fiber.StatusOK)
}

func (h *AnalyticsHandler) GetMonthlyRecap(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)
	month := c.Params("month")

	recap, err := h.service.GetMonthlyRecap(userID, month)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch monthly recap"})
	}

	return c.JSON(recap)
}

func (h *AnalyticsHandler) GetAudioStats(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)
	stats, err := h.service.GetAudioStats(userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch audio stats"})
	}
	return c.JSON(stats)
}


