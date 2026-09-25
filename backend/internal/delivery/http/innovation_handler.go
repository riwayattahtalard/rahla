package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type InnovationHandler struct {
	service service.InnovationService
}

func NewInnovationHandler(router fiber.Router, service service.InnovationService) {
	handler := &InnovationHandler{service: service}
	
	router.Get("/garden", handler.GetGarden)
	router.Post("/compass", handler.GetGuidance)
	router.Post("/pulse", handler.Pulse)
	router.Get("/pulses", handler.GetPulses)
}

func (h *InnovationHandler) GetGarden(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)
	state, err := h.service.GetGarden(userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(state)
}

func (h *InnovationHandler) GetGuidance(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)
	var payload struct {
		Mood string `json:"mood"`
	}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	
	guidance, err := h.service.GetCompassGuidance(userID, payload.Mood)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(guidance)
}

func (h *InnovationHandler) Pulse(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)
	if err := h.service.BroadcastPulse(userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(200)
}

func (h *InnovationHandler) GetPulses(c *fiber.Ctx) error {
	pulses, err := h.service.GetLivePulses()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(pulses)
}
