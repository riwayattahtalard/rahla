package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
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
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}
	state, err := h.service.GetGarden(userID)
	if err != nil {
		return err
	}
	return c.JSON(state)
}

func (h *InnovationHandler) GetGuidance(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}
	var payload struct {
		Mood string `json:"mood"`
	}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}

	guidance, err := h.service.GetCompassGuidance(userID, payload.Mood)
	if err != nil {
		return err
	}
	return c.JSON(guidance)
}

func (h *InnovationHandler) Pulse(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}
	if err := h.service.BroadcastPulse(userID); err != nil {
		return err
	}
	return c.SendStatus(200)
}

func (h *InnovationHandler) GetPulses(c *fiber.Ctx) error {
	pulses, err := h.service.GetLivePulses()
	if err != nil {
		return err
	}
	return c.JSON(pulses)
}
