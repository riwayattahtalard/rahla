package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type GoalHandler struct {
	service service.GoalService
}

func NewGoalHandler(router fiber.Router, service service.GoalService) {
	handler := &GoalHandler{service: service}

	goals := router.Group("/goals")
	goals.Get("/", handler.GetGoals)
	goals.Post("/", handler.SetGoal)
}

func (h *GoalHandler) GetGoals(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)
	goals, err := h.service.GetUserGoals(userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch goals"})
	}
	return c.JSON(goals)
}

func (h *GoalHandler) SetGoal(c *fiber.Ctx) error {
	userID, _ := GetUserID(c)
	var payload struct {
		GoalType    string `json:"goal_type"`
		TargetValue int    `json:"target_value"`
		Frequency   string `json:"frequency"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.service.SetGoal(userID, payload.GoalType, payload.TargetValue, payload.Frequency)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to set goal"})
	}

	return c.SendStatus(fiber.StatusOK)
}
