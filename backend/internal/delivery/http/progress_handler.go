package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type ProgressHandler struct {
	service service.ProgressService
}

// NewProgressHandler registers /progress routes (XP, streak, leagues, quests).
func NewProgressHandler(router fiber.Router, svc service.ProgressService) {
	h := &ProgressHandler{service: svc}
	g := router.Group("/progress")
	g.Get("/", h.Summary)
	g.Put("/settings", h.Settings)
	g.Post("/quests/:key/claim", h.ClaimQuest)
	g.Get("/leagues", h.Leagues)
}

func (h *ProgressHandler) Summary(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	sum, err := h.service.Summary(userID)
	if err != nil {
		return err
	}
	return c.JSON(sum)
}

// PUT /api/progress/settings {"daily_goal": 20, "timezone": "Europe/Paris"} — both optional.
func (h *ProgressHandler) Settings(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var req struct {
		DailyGoal *int    `json:"daily_goal"`
		Timezone  *string `json:"timezone"`
	}
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	sum, err := h.service.UpdateSettings(userID, req.DailyGoal, req.Timezone)
	if err != nil {
		return err
	}
	return c.JSON(sum)
}

func (h *ProgressHandler) ClaimQuest(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	sum, err := h.service.ClaimQuest(userID, c.Params("key"))
	if err != nil {
		return err
	}
	return c.JSON(sum)
}

func (h *ProgressHandler) Leagues(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	leagues, err := h.service.Leagues(userID)
	if err != nil {
		return err
	}
	return c.JSON(leagues)
}
