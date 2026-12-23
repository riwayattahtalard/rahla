package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type AnalyticsHandler struct {
	service service.AnalyticsService
}

// NewAnalyticsAdminHandler registers the global statistics (admin group).
func NewAnalyticsAdminHandler(admin fiber.Router, service service.AnalyticsService) {
	handler := &AnalyticsHandler{service: service}
	admin.Get("/analytics/stats", handler.GetStats)
}

func NewAnalyticsHandler(router fiber.Router, service service.AnalyticsService) {
	handler := &AnalyticsHandler{service: service}

	// Create a dedicated group for /api/analytics
	analytics := router.Group("/analytics")

	// Events the app reports itself (an allowlist, see domain.ClientEventTypes)
	analytics.Post("/log", handler.LogEvent)

	// User facing Journey endpoint
	analytics.Get("/journey", handler.GetUserJourney)
	analytics.Get("/journey/:userID", handler.GetPublicJourney)
	analytics.Post("/privacy", handler.TogglePrivacy)
	analytics.Get("/recap/:month", handler.GetMonthlyRecap)
	analytics.Get("/audio", handler.GetAudioStats)
}

func (h *AnalyticsHandler) LogEvent(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}

	var payload struct {
		EventType  string                 `json:"event_type"`
		EntityType string                 `json:"entity_type"`
		EntityID   string                 `json:"entity_id"`
		Metadata   map[string]interface{} `json:"metadata"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return apperror.BadRequest("invalid request body")
	}

	if payload.Metadata == nil {
		payload.Metadata = map[string]interface{}{}
	}
	payload.Metadata[domain.MetaOccurredAt] = occurredAt(c)
	err := h.service.RecordClientEvent(userID, payload.EventType, payload.EntityType, payload.EntityID, payload.Metadata)
	if err != nil {
		return err
	}

	return c.SendStatus(fiber.StatusOK)
}

func (h *AnalyticsHandler) GetUserJourney(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}

	journey, err := h.service.GetUserJourney(userID)
	if err != nil {
		return err
	}

	return c.JSON(journey)
}
func (h *AnalyticsHandler) GetStats(c *fiber.Ctx) error {
	stats, err := h.service.GetDashboardData()
	if err != nil {
		return err
	}

	return c.JSON(stats)
}
func (h *AnalyticsHandler) GetPublicJourney(c *fiber.Ctx) error {
	targetID := c.Params("userID")
	journey, err := h.service.GetPublicJourney(targetID)
	if err != nil {
		return err
	}
	return c.JSON(journey)
}

func (h *AnalyticsHandler) TogglePrivacy(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}
	var payload struct {
		Public bool `json:"public"`
	}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.service.UpdatePrivacy(userID, payload.Public)
	if err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusOK)
}

func (h *AnalyticsHandler) GetMonthlyRecap(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}
	month := c.Params("month")

	recap, err := h.service.GetMonthlyRecap(userID, month)
	if err != nil {
		return err
	}

	return c.JSON(recap)
}

func (h *AnalyticsHandler) GetAudioStats(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}
	stats, err := h.service.GetAudioStats(userID)
	if err != nil {
		return err
	}
	return c.JSON(stats)
}
