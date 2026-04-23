package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/domain"
)

type InnovationHandler struct {
	useCase domain.InnovationUsecase
}

func NewInnovationHandler(router fiber.Router, useCase domain.InnovationUsecase) {
	handler := &InnovationHandler{useCase: useCase}
	
	router.Get("/garden", handler.GetGarden)
	router.Post("/compass", handler.GetGuidance)
	router.Post("/pulse", handler.Pulse)
	router.Get("/pulses", handler.GetPulses)
}

func (h *InnovationHandler) GetGarden(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	state, err := h.useCase.GetGarden(userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(state)
}

func (h *InnovationHandler) GetGuidance(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	var payload struct {
		Mood string `json:"mood"`
	}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	
	guidance, err := h.useCase.GetCompassGuidance(userID, payload.Mood)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(guidance)
}

func (h *InnovationHandler) Pulse(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	if err := h.useCase.BroadcastPulse(userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(200)
}

func (h *InnovationHandler) GetPulses(c *fiber.Ctx) error {
	pulses, err := h.useCase.GetLivePulses()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(pulses)
}
