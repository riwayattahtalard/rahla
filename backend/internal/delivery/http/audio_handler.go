package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/domain"
)

type AudioHandler struct {
	useCase domain.AudioUsecase
}

func NewAudioHandler(router fiber.Router, useCase domain.AudioUsecase) {
	handler := &AudioHandler{useCase: useCase}

	audio := router.Group("/audio")
	audio.Get("/reciters", handler.GetReciters)
	audio.Get("/:type/:id", handler.GetAudio)
}

func (h *AudioHandler) GetReciters(c *fiber.Ctx) error {
	reciters, err := h.useCase.GetReciters()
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

	audio, err := h.useCase.GetAudioForEntity(entityType, entityID, reciterID)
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

