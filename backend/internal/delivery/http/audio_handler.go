package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type AudioHandler struct {
	service service.AudioService
}

func NewAudioHandler(router fiber.Router, service service.AudioService) {
	handler := &AudioHandler{service: service}

	audio := router.Group("/audio")
	audio.Get("/reciters", handler.GetReciters)
	audio.Get("/:type/:id", handler.GetAudio)
}

func (h *AudioHandler) GetReciters(c *fiber.Ctx) error {
	reciters, err := h.service.GetReciters()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to fetch reciters",
		})
	}
	return c.JSON(reciters)
}

func (h *AudioHandler) GetAudio(c *fiber.Ctx) error {
	entityType := c.Params("type")
	entityID := c.Params("id")
	reciterID := c.QueryInt("reciter_id", 0)

	audio, err := h.service.GetAudioForEntity(entityType, entityID, reciterID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to fetch audio metadata",
		})
	}
	
	if audio == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Audio not found for this entity",
		})
	}

	return c.JSON(audio)
}

