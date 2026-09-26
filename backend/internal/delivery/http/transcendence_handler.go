package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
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

	// Tafsir (Quran.com commentary)
	group.Get("/tafsir/:surah/:ayah", handler.GetTafsir)

	// Pulse
	group.Get("/pulse", handler.GetPulseStats)
	group.Post("/pulse", handler.TriggerPulse)
}

func (h *TranscendenceHandler) GetHabits(c *fiber.Ctx) error {
	userID, uerr := currentUserUUID(c)
	if uerr != nil {
		return uerr
	}

	habits, err := h.service.GetHabits(c.Context(), userID)
	if err != nil {
		return err
	}
	return c.JSON(habits)
}

func (h *TranscendenceHandler) AddHabit(c *fiber.Ctx) error {
	userID, uerr := currentUserUUID(c)
	if uerr != nil {
		return uerr
	}

	habit := new(domain.Habit)
	if err := c.BodyParser(habit); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid request body"})
	}

	if err := h.service.AddHabit(c.Context(), userID, habit); err != nil {
		return err
	}
	return c.Status(201).JSON(habit)
}

func (h *TranscendenceHandler) TrackHabit(c *fiber.Ctx) error {
	userID, uerr := currentUserUUID(c)
	if uerr != nil {
		return uerr
	}

	var req struct {
		HabitID uint `json:"habit_id"`
		Value   int  `json:"value"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid request body"})
	}

	if err := h.service.TrackHabit(c.Context(), userID, req.HabitID, req.Value); err != nil {
		return err
	}
	return c.SendStatus(200)
}

func (h *TranscendenceHandler) GetTafsir(c *fiber.Ctx) error {
	userID, uerr := currentUserUUID(c)
	if uerr != nil {
		return uerr
	}

	surah, perr := paramInt(c, "surah")
	if perr != nil {
		return perr
	}
	ayah, perr := paramInt(c, "ayah")
	if perr != nil {
		return perr
	}

	insight, err := h.service.GetTafsirInsight(c.Context(), userID, surah, ayah, c.Query("lang", "en"))
	if err != nil {
		return err
	}
	return c.JSON(insight)
}

func (h *TranscendenceHandler) GetPulseStats(c *fiber.Ctx) error {
	stats, err := h.service.GetPulseStats(c.Context())
	if err != nil {
		return err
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
		return err
	}
	return c.SendStatus(200)
}
