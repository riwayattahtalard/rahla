package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/domain"
)

type CircleHandler struct {
	useCase domain.CircleUsecase
}

func NewCircleHandler(router fiber.Router, useCase domain.CircleUsecase) {
	handler := &CircleHandler{useCase: useCase}

	circles := router.Group("/circles")
	
	circles.Post("/", handler.CreateCircle)
	circles.Get("/", handler.GetMyCircles)
	circles.Post("/join", handler.JoinCircle)
	circles.Get("/:id", handler.GetCircleDetails)
	circles.Get("/:id/analytics", handler.GetCircleAnalytics)
	circles.Get("/:id/activities", handler.GetActivityFeed)
	circles.Delete("/:id/leave", handler.LeaveCircle)
	
	circles.Get("/:id/goals", handler.GetCircleGoals)
	circles.Post("/:id/goals", handler.SetCircleGoal)
	circles.Get("/:id/reflections", handler.GetReflections)
	circles.Post("/:id/reflections", handler.AddReflection)
	circles.Put("/:id/theme", handler.SetTheme)
}





func (h *CircleHandler) CreateCircle(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)

	var payload struct {
		Name        string `json:"name"`
		Description string `json:"description"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}

	circle, err := h.useCase.CreateCircle(userID, payload.Name, payload.Description)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to create circle"})
	}

	return c.Status(201).JSON(circle)
}

func (h *CircleHandler) GetMyCircles(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)

	circles, err := h.useCase.GetMyCircles(userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to fetch circles"})
	}

	return c.JSON(circles)
}

func (h *CircleHandler) JoinCircle(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)

	var payload struct {
		InviteCode string `json:"invite_code"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.useCase.JoinCircle(userID, payload.InviteCode)
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}

	return c.SendStatus(200)
}

func (h *CircleHandler) GetCircleDetails(c *fiber.Ctx) error {
	id := c.Params("id")

	circle, progress, err := h.useCase.GetCircleDetails(id)
	if err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "Circle not found"})
	}

	return c.JSON(fiber.Map{
		"circle":      circle,
		"leaderboard": progress,
	})
}

func (h *CircleHandler) LeaveCircle(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	id := c.Params("id")

	err := h.useCase.LeaveCircle(id, userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to leave circle"})
	}

	return c.SendStatus(200)
}
func (h *CircleHandler) GetCircleAnalytics(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	id := c.Params("id")

	analytics, err := h.useCase.GetCircleAnalytics(id, userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to fetch circle analytics"})
	}

	return c.JSON(analytics)
}

func (h *CircleHandler) GetActivityFeed(c *fiber.Ctx) error {
	id := c.Params("id")
	activities, err := h.useCase.GetCircleActivityFeed(id)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch activity feed"})
	}
	return c.JSON(activities)
}

func (h *CircleHandler) SetCircleGoal(c *fiber.Ctx) error {
	circleID := c.Params("id")
	var payload struct {
		GoalType    string `json:"goal_type"`
		TargetValue int    `json:"target_value"`
		Frequency   string `json:"frequency"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.useCase.SetCircleGoal(circleID, payload.GoalType, payload.TargetValue, payload.Frequency)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to set circle goal"})
	}

	return c.SendStatus(200)
}

func (h *CircleHandler) GetCircleGoals(c *fiber.Ctx) error {
	circleID := c.Params("id")
	goals, err := h.useCase.GetCircleGoals(circleID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to fetch circle goals"})
	}

	return c.JSON(goals)
}

func (h *CircleHandler) AddReflection(c *fiber.Ctx) error {
	circleID := c.Params("id")
	userID := c.Locals("userID").(string)

	var payload struct {
		Content string `json:"content"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.useCase.AddReflection(circleID, userID, payload.Content)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to add reflection"})
	}

	return c.SendStatus(201)
}

func (h *CircleHandler) GetReflections(c *fiber.Ctx) error {
	circleID := c.Params("id")
	reflections, err := h.useCase.GetReflections(circleID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to fetch reflections"})
	}

	return c.JSON(reflections)
}

func (h *CircleHandler) SetTheme(c *fiber.Ctx) error {
	circleID := c.Params("id")
	var payload struct {
		Theme string `json:"theme"`
	}

	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}

	err := h.useCase.SetTheme(circleID, payload.Theme)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Failed to set theme"})
	}

	return c.SendStatus(200)
}



