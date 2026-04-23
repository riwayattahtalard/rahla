package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/domain"
)

type GoalHandler struct {
	useCase domain.GoalUsecase
}

func NewGoalHandler(router fiber.Router, useCase domain.GoalUsecase) {
	handler := &GoalHandler{useCase: useCase}

	goals := router.Group("/goals")
	goals.Get("/", handler.GetGoals)
	goals.Post("/", handler.SetGoal)
}

func (h *GoalHandler) GetGoals(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	goals, err := h.useCase.GetUserGoals(userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch goals"})
	}
	return c.JSON(goals)
}

func (h *GoalHandler) SetGoal(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	var payload struct {
		GoalType    string `json:"goal_type"`
		TargetValue int    `json:"target_value"`
		Frequency   string `json:"frequency"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.useCase.SetGoal(userID, payload.GoalType, payload.TargetValue, payload.Frequency)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to set goal"})
	}

	return c.SendStatus(fiber.StatusOK)
}
