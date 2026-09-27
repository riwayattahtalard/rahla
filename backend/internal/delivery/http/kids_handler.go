package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type KidsHandler struct {
	service service.KidsService
}

// NewKidsHandler registers /kids routes (kids mode) on the JWT-protected router.
// The authenticated user is always the parent.
func NewKidsHandler(router fiber.Router, svc service.KidsService) {
	h := &KidsHandler{service: svc}
	g := router.Group("/kids")
	g.Get("/curriculum", h.Curriculum)
	g.Get("/", h.List)
	g.Post("/", h.Create)
	g.Put("/:id", h.Update)
	g.Delete("/:id", h.Delete)
	g.Get("/:id/progress", h.Progress)
	g.Post("/:id/lessons/:key", h.CompleteLesson)
}

type kidRequest struct {
	Name   string `json:"name"`
	Avatar string `json:"avatar"`
}

// GET /api/kids/curriculum — the whole Qaida course (static, cacheable by the app).
func (h *KidsHandler) Curriculum(c *fiber.Ctx) error {
	c.Set(fiber.HeaderCacheControl, "private, max-age=86400")
	return c.JSON(h.service.Curriculum())
}

func (h *KidsHandler) List(c *fiber.Ctx) error {
	parentID, err := currentUser(c)
	if err != nil {
		return err
	}
	kids, err := h.service.ListKids(parentID)
	if err != nil {
		return err
	}
	return c.JSON(kids)
}

func (h *KidsHandler) Create(c *fiber.Ctx) error {
	parentID, err := currentUser(c)
	if err != nil {
		return err
	}
	var req kidRequest
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	kid, err := h.service.CreateKid(parentID, req.Name, req.Avatar)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(kid)
}

func (h *KidsHandler) Update(c *fiber.Ctx) error {
	parentID, err := currentUser(c)
	if err != nil {
		return err
	}
	kidID, err := paramInt(c, "id")
	if err != nil {
		return err
	}
	var req kidRequest
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	kid, err := h.service.UpdateKid(parentID, kidID, req.Name, req.Avatar)
	if err != nil {
		return err
	}
	return c.JSON(kid)
}

func (h *KidsHandler) Delete(c *fiber.Ctx) error {
	parentID, err := currentUser(c)
	if err != nil {
		return err
	}
	kidID, err := paramInt(c, "id")
	if err != nil {
		return err
	}
	if err := h.service.DeleteKid(parentID, kidID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *KidsHandler) Progress(c *fiber.Ctx) error {
	parentID, err := currentUser(c)
	if err != nil {
		return err
	}
	kidID, err := paramInt(c, "id")
	if err != nil {
		return err
	}
	progress, err := h.service.Progress(parentID, kidID)
	if err != nil {
		return err
	}
	return c.JSON(progress)
}

// POST /api/kids/:id/lessons/:key {"mistakes": 1}
func (h *KidsHandler) CompleteLesson(c *fiber.Ctx) error {
	parentID, err := currentUser(c)
	if err != nil {
		return err
	}
	kidID, err := paramInt(c, "id")
	if err != nil {
		return err
	}
	var req struct {
		Mistakes int `json:"mistakes"`
	}
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	res, err := h.service.CompleteLesson(parentID, kidID, c.Params("key"), req.Mistakes)
	if err != nil {
		return err
	}
	return c.JSON(res)
}
