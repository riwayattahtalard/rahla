package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

// CircleHandler is thin: it parses input and delegates. Access rules
// (member / owner) live in the service, errors go to the global handler.
type CircleHandler struct {
	service service.CircleService
}

func NewCircleHandler(router fiber.Router, svc service.CircleService) {
	h := &CircleHandler{service: svc}

	circles := router.Group("/circles")
	circles.Post("/", h.CreateCircle)
	circles.Get("/", h.GetMyCircles)
	circles.Post("/join", h.JoinCircle)
	circles.Get("/:id", h.GetCircleDetails)
	circles.Get("/:id/analytics", h.GetCircleAnalytics)
	circles.Get("/:id/activities", h.GetActivityFeed)
	circles.Delete("/:id/leave", h.LeaveCircle)
	circles.Delete("/:id/members/:uid", h.RemoveMember)
	circles.Get("/:id/goals", h.GetCircleGoals)
	circles.Post("/:id/goals", h.SetCircleGoal)
	circles.Get("/:id/reflections", h.GetReflections)
	circles.Post("/:id/reflections", h.AddReflection)
	circles.Put("/:id/theme", h.SetTheme)
}

func (h *CircleHandler) CreateCircle(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var body struct {
		Name        string `json:"name"`
		Description string `json:"description"`
	}
	if err := c.BodyParser(&body); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	circle, err := h.service.CreateCircle(userID, body.Name, body.Description)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(circle)
}

func (h *CircleHandler) GetMyCircles(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	circles, err := h.service.GetMyCircles(userID)
	if err != nil {
		return err
	}
	return c.JSON(circles)
}

func (h *CircleHandler) JoinCircle(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var body struct {
		InviteCode string `json:"invite_code"`
	}
	if err := c.BodyParser(&body); err != nil || body.InviteCode == "" {
		return apperror.BadRequest("invite_code is required")
	}
	if err := h.service.JoinCircle(userID, body.InviteCode); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusOK)
}

func (h *CircleHandler) GetCircleDetails(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	circle, leaderboard, err := h.service.GetCircleDetails(c.Params("id"), userID)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"circle": circle, "leaderboard": leaderboard})
}

func (h *CircleHandler) RemoveMember(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	if err := h.service.RemoveMember(c.Params("id"), userID, c.Params("uid")); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *CircleHandler) LeaveCircle(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	if err := h.service.LeaveCircle(c.Params("id"), userID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusOK)
}

func (h *CircleHandler) GetCircleAnalytics(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	analytics, err := h.service.GetCircleAnalytics(c.Params("id"), userID)
	if err != nil {
		return err
	}
	return c.JSON(analytics)
}

func (h *CircleHandler) GetActivityFeed(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	activities, err := h.service.GetCircleActivityFeed(c.Params("id"), userID)
	if err != nil {
		return err
	}
	return c.JSON(activities)
}

func (h *CircleHandler) SetCircleGoal(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var body struct {
		GoalType    string `json:"goal_type"`
		TargetValue int    `json:"target_value"`
		Frequency   string `json:"frequency"`
	}
	if err := c.BodyParser(&body); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.SetCircleGoal(c.Params("id"), userID, body.GoalType, body.TargetValue, body.Frequency); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusOK)
}

func (h *CircleHandler) GetCircleGoals(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	goals, err := h.service.GetCircleGoals(c.Params("id"), userID)
	if err != nil {
		return err
	}
	return c.JSON(goals)
}

func (h *CircleHandler) AddReflection(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var body struct {
		Content string `json:"content"`
	}
	if err := c.BodyParser(&body); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.AddReflection(c.Params("id"), userID, body.Content); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusCreated)
}

func (h *CircleHandler) GetReflections(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	reflections, err := h.service.GetReflections(c.Params("id"), userID)
	if err != nil {
		return err
	}
	return c.JSON(reflections)
}

func (h *CircleHandler) SetTheme(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var body struct {
		Theme string `json:"theme"`
	}
	if err := c.BodyParser(&body); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.SetTheme(c.Params("id"), userID, body.Theme); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusOK)
}
