package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type TranscendenceHandler struct {
	service service.TranscendenceService
}

func NewTranscendenceHandler(router fiber.Router, service service.TranscendenceService) {
	handler := &TranscendenceHandler{service: service}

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
	userIDStr, _ := GetUserID(c)
	userID, _ := uuid.Parse(userIDStr)

	habits, err := h.service.GetHabits(c.Context(), userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(habits)
}

func (h *TranscendenceHandler) AddHabit(c *fiber.Ctx) error {
	userIDStr, _ := GetUserID(c)
	userID, _ := uuid.Parse(userIDStr)

	habit := new(domain.Habit)
	if err := c.BodyParser(habit); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid request body"})
	}

	if err := h.service.AddHabit(c.Context(), userID, habit); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(201).JSON(habit)
}

func (h *TranscendenceHandler) TrackHabit(c *fiber.Ctx) error {
	userIDStr, _ := GetUserID(c)
	userID, _ := uuid.Parse(userIDStr)

	var req struct {
		HabitID uint `json:"habit_id"`
		Value   int  `json:"value"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid request body"})
	}

	if err := h.service.TrackHabit(c.Context(), userID, req.HabitID, req.Value); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(200)
}

func (h *TranscendenceHandler) GetTafsir(c *fiber.Ctx) error {
	userIDStr, _ := GetUserID(c)
	userID, _ := uuid.Parse(userIDStr)

	surah, _ := c.ParamsInt("surah")
	ayah, _ := c.ParamsInt("ayah")

	insight, err := h.service.GetTafsirInsight(c.Context(), userID, surah, ayah)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(insight)
}

func (h *TranscendenceHandler) GetPulseStats(c *fiber.Ctx) error {
	stats, err := h.service.GetPulseStats(c.Context())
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

	if err := h.service.TriggerPulse(c.Context(), req.Type, req.Value, req.Country); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(200)
}
