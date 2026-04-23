package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/username/quarn-backend/internal/domain"
)

type TranscendenceHandler struct {
	useCase domain.TranscendenceUseCase
}

func NewTranscendenceHandler(router fiber.Router, useCase domain.TranscendenceUseCase) {
	handler := &TranscendenceHandler{useCase: useCase}

	group := router.Group("/transcendence")
	
	// Habits
	group.Get("/habits", handler.GetHabits)
	group.Post("/habits", handler.AddHabit)
	group.Post("/habits/log", handler.TrackHabit)

	// AI Tafsir
	group.Get("/tafsir/:surah/:ayah", handler.GetTafsir)

	// Pulse
	group.Get("/pulse", handler.GetPulseStats)
	group.Post("/pulse", handler.TriggerPulse)
}

func (h *TranscendenceHandler) GetHabits(c *fiber.Ctx) error {
	userIDStr := c.Locals("userID").(string)
	userID, _ := uuid.Parse(userIDStr)

	habits, err := h.useCase.GetHabits(c.Context(), userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(habits)
}

func (h *TranscendenceHandler) AddHabit(c *fiber.Ctx) error {
	userIDStr := c.Locals("userID").(string)
	userID, _ := uuid.Parse(userIDStr)

	habit := new(domain.Habit)
	if err := c.BodyParser(habit); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid request body"})
	}

	if err := h.useCase.AddHabit(c.Context(), userID, habit); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(201).JSON(habit)
}

func (h *TranscendenceHandler) TrackHabit(c *fiber.Ctx) error {
	userIDStr := c.Locals("userID").(string)
	userID, _ := uuid.Parse(userIDStr)

	var req struct {
		HabitID uint `json:"habit_id"`
		Value   int  `json:"value"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid request body"})
	}

	if err := h.useCase.TrackHabit(c.Context(), userID, req.HabitID, req.Value); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(200)
}

func (h *TranscendenceHandler) GetTafsir(c *fiber.Ctx) error {
	userIDStr := c.Locals("userID").(string)
	userID, _ := uuid.Parse(userIDStr)

	surah, _ := c.ParamsInt("surah")
	ayah, _ := c.ParamsInt("ayah")

	insight, err := h.useCase.GetTafsirInsight(c.Context(), userID, surah, ayah)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(insight)
}

func (h *TranscendenceHandler) GetPulseStats(c *fiber.Ctx) error {
	stats, err := h.useCase.GetPulseStats(c.Context())
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(stats)
}

func (h *TranscendenceHandler) TriggerPulse(c *fiber.Ctx) error {
	var req struct {
		Type    string `json:"type"`
		Value   int    `json:"value"`
		Country string `json:"country"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid request body"})
	}

	if err := h.useCase.TriggerPulse(c.Context(), req.Type, req.Value, req.Country); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(200)
}
