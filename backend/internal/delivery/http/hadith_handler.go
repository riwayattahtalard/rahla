package http

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type HadithHandler struct{ service service.HadithService }

// NewHadithHandler: published hadith collections, open to guests.
func NewHadithHandler(public fiber.Router, svc service.HadithService) {
	h := &HadithHandler{service: svc}
	public.Get("/hadiths/collections", h.Collections)
	public.Get("/hadiths/collections/:slug", h.Collection)
	public.Get("/hadiths/today", h.Today)
	public.Get("/hadiths/search", h.Search)
}

// NewHadithAdminHandler: every collection, and publishing one after review.
func NewHadithAdminHandler(admin fiber.Router, svc service.HadithService) {
	h := &HadithHandler{service: svc}
	admin.Get("/hadiths/collections", h.AdminCollections)
	admin.Put("/hadiths/collections/:slug/published", h.SetPublished)
}

func (h *HadithHandler) Collections(c *fiber.Ctx) error {
	list, err := h.service.Collections()
	if err != nil {
		return err
	}
	return c.JSON(list)
}

// GET /api/hadiths/collections/:slug?lang=fr&page=2
func (h *HadithHandler) Collection(c *fiber.Ctx) error {
	col, hadiths, err := h.service.Collection(c.Params("slug"), c.Query("lang", "en"), c.QueryInt("page", 1))
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"collection": col, "hadiths": hadiths})
}

// GET /api/hadiths/today?lang=fr — 204 when no collection is published.
func (h *HadithHandler) Today(c *fiber.Ctx) error {
	hadith, err := h.service.Today(time.Now(), c.Query("lang", "en"))
	if err != nil {
		return err
	}
	if hadith == nil {
		return c.SendStatus(fiber.StatusNoContent)
	}
	return c.JSON(hadith)
}

// GET /api/hadiths/search?q=...&lang=fr
func (h *HadithHandler) Search(c *fiber.Ctx) error {
	list, err := h.service.Search(c.Query("q"), c.Query("lang", "en"))
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *HadithHandler) AdminCollections(c *fiber.Ctx) error {
	list, err := h.service.AdminCollections()
	if err != nil {
		return err
	}
	return c.JSON(list)
}

// PUT /api/admin/hadiths/collections/:slug/published  { "published": true }
func (h *HadithHandler) SetPublished(c *fiber.Ctx) error {
	var req struct {
		Published *bool `json:"published"`
	}
	if err := c.BodyParser(&req); err != nil || req.Published == nil {
		return apperror.BadRequest("published (true or false) is required")
	}
	if err := h.service.SetPublished(c.Params("slug"), *req.Published); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}
