package http

import (
	"strconv"

	"github.com/gofiber/fiber/v2"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type AlphabetHandler struct {
	service service.AlphabetService
}

func NewAlphabetHandler(router fiber.Router, service service.AlphabetService) {
	handler := &AlphabetHandler{service: service}

	alphabet := router.Group("/alphabet")
	alphabet.Get("/lessons", handler.GetLessons)
	alphabet.Get("/lessons/:lesson_id/exercises", handler.GetExercises)
	alphabet.Post("/exercises/:id/attempt", handler.SaveAttempt)
}

// GET /api/alphabet/lessons
func (h *AlphabetHandler) GetLessons(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return fiber.ErrUnauthorized
	}
	lessons, err := h.service.GetLessons(userID)
	if err != nil {
		return err
	}
	return c.JSON(lessons)
}

// GET /api/alphabet/lessons/:lesson_id/exercises
func (h *AlphabetHandler) GetExercises(c *fiber.Ctx) error {
	lessonID, err := strconv.Atoi(c.Params("lesson_id"))
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid lesson_id")
	}
	exercises, err := h.service.GetExercises(lessonID)
	if err != nil {
		return err
	}
	return c.JSON(exercises)
}

// POST /api/alphabet/exercises/:id/attempt
// Records any exercise result. For speaking, on-device ASR evaluates pronunciation
// and sends the score — no server-side audio processing needed.
func (h *AlphabetHandler) SaveAttempt(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return fiber.ErrUnauthorized
	}

	exerciseID, err := strconv.Atoi(c.Params("id"))
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid exercise id")
	}

	payload := struct {
		IsCorrect   bool    `json:"is_correct"`
		Score       float64 `json:"score"`
		TimeSpentMs int     `json:"time_spent_ms"`
	}{}
	if err := c.BodyParser(&payload); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid request body")
	}

	if err := h.service.SaveAttempt(userID, exerciseID, payload.IsCorrect, payload.Score, payload.TimeSpentMs); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusOK)
}
