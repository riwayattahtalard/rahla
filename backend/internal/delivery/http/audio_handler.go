package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type AudioHandler struct {
	service service.AudioService
}

// NewAudioHandler: recitation metadata, public (guests listen too).
func NewAudioHandler(router fiber.Router, service service.AudioService) {
	handler := &AudioHandler{service: service}

	audio := router.Group("/audio")
	audio.Get("/reciters", handler.GetReciters)
	audio.Get("/:type/:id", handler.GetAudio)
}

func (h *AudioHandler) GetReciters(c *fiber.Ctx) error {
	reciters, err := h.service.GetReciters()
	if err != nil {
		return err
	}
	return c.JSON(reciters)
}

func (h *AudioHandler) GetAudio(c *fiber.Ctx) error {
	entityType := c.Params("type")
	entityID := c.Params("id")
	reciterID := c.QueryInt("reciter_id", 0)

	audio, err := h.service.GetAudioForEntity(entityType, entityID, reciterID)
	if err != nil {
		return err
	}

	if audio == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Audio not found for this entity",
		})
	}

	return c.JSON(audio)
}
