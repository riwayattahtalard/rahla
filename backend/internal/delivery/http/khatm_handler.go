package http

import (
	"strconv"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type KhatmHandler struct {
	service service.KhatmService
}

// NewKhatmHandler registers /khatm routes on the JWT-protected router.
func NewKhatmHandler(router fiber.Router, svc service.KhatmService) {
	h := &KhatmHandler{service: svc}
	g := router.Group("/khatm")
	g.Get("/", h.Status)
	g.Post("/", h.Start)
	g.Delete("/", h.Abandon)
	g.Post("/days/:day", h.MarkDone)
	g.Delete("/days/:day", h.MarkUndone)
}

// GET /api/khatm — the active plan, or {"plan": null}.
func (h *KhatmHandler) Status(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	st, err := h.service.Status(userID)
	if err != nil {
		return err
	}
	if st == nil {
		return c.JSON(fiber.Map{"plan": nil})
	}
	return c.JSON(st)
}

// POST /api/khatm {"days": 30, "start_date": "2027-02-08"}
func (h *KhatmHandler) Start(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	var req struct {
		Days      int    `json:"days"`
		StartDate string `json:"start_date"` // YYYY-MM-DD, optional (default today)
	}
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	var startOn *time.Time
	if req.StartDate != "" {
		on, ok := domain.ParseDay(req.StartDate)
		if !ok {
			return apperror.BadRequest("start_date must be YYYY-MM-DD")
		}
		startOn = &on
	}
	st, err := h.service.Start(userID, req.Days, startOn)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(st)
}

func (h *KhatmHandler) Abandon(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	if err := h.service.Abandon(userID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *KhatmHandler) mark(c *fiber.Ctx, done bool) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	day, err := strconv.Atoi(c.Params("day"))
	if err != nil {
		return apperror.BadRequest("invalid day")
	}
	st, err := h.service.MarkDay(userID, day, done)
	if err != nil {
		return err
	}
	return c.JSON(st)
}

func (h *KhatmHandler) MarkDone(c *fiber.Ctx) error   { return h.mark(c, true) }
func (h *KhatmHandler) MarkUndone(c *fiber.Ctx) error { return h.mark(c, false) }
