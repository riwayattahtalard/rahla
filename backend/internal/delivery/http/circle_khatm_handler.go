package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type CircleKhatmHandler struct {
	service service.CircleKhatmService
}

// NewCircleKhatmHandler registers /circles/:id/khatms (JWT-protected): the
// khatms a circle shares, juz by juz.
func NewCircleKhatmHandler(router fiber.Router, svc service.CircleKhatmService) {
	h := &CircleKhatmHandler{service: svc}
	g := router.Group("/circles/:id/khatms")
	g.Get("/", h.List)
	g.Post("/", h.Create)
	g.Delete("/:kid", h.Delete)
	g.Post("/:kid/juz/:juz/claim", h.Claim)
	g.Delete("/:kid/juz/:juz/claim", h.Release)
	g.Post("/:kid/juz/:juz/done", h.Done)
	g.Delete("/:kid/juz/:juz/done", h.Undone)
}

func (h *CircleKhatmHandler) List(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	list, err := h.service.List(c.Params("id"), userID)
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *CircleKhatmHandler) Create(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var req struct {
		Title string `json:"title"`
	}
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	k, err := h.service.Create(c.Params("id"), userID, req.Title)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(k)
}

func (h *CircleKhatmHandler) Delete(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	kid, err := c.ParamsInt("kid")
	if err != nil {
		return apperror.BadRequest("invalid khatm id")
	}
	if err := h.service.Delete(c.Params("id"), kid, userID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// juzAction parses the user, khatm and juz, then runs one action on them.
func (h *CircleKhatmHandler) juzAction(c *fiber.Ctx, run func(circleID string, kid, juz int, userID string) (*domain.CircleKhatm, error)) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	kid, err1 := c.ParamsInt("kid")
	juz, err2 := c.ParamsInt("juz")
	if err1 != nil || err2 != nil {
		return apperror.BadRequest("invalid khatm or juz")
	}
	k, err := run(c.Params("id"), kid, juz, userID)
	if err != nil {
		return err
	}
	return c.JSON(k)
}

func (h *CircleKhatmHandler) Claim(c *fiber.Ctx) error { return h.juzAction(c, h.service.Claim) }

func (h *CircleKhatmHandler) Release(c *fiber.Ctx) error { return h.juzAction(c, h.service.Release) }

func (h *CircleKhatmHandler) Done(c *fiber.Ctx) error {
	return h.juzAction(c, func(circleID string, kid, juz int, userID string) (*domain.CircleKhatm, error) {
		return h.service.SetDone(circleID, kid, juz, userID, true)
	})
}

func (h *CircleKhatmHandler) Undone(c *fiber.Ctx) error {
	return h.juzAction(c, func(circleID string, kid, juz int, userID string) (*domain.CircleKhatm, error) {
		return h.service.SetDone(circleID, kid, juz, userID, false)
	})
}
