package http

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type SeasonHandler struct {
	service service.SeasonService
}

// NewSeasonHandler registers the public routes: the country's calendar
// (month starts, zakat al-fitr) and the announcements the app turns into
// notifications. Both are read in the background by the app.
func NewSeasonHandler(public fiber.Router, svc service.SeasonService) {
	h := &SeasonHandler{service: svc}
	public.Get("/season/calendar", h.Calendar)
	public.Get("/announcements", h.Announcements)
}

// NewSeasonAdminHandler: the admin sets month starts, zakat al-fitr amounts
// and announcements.
func NewSeasonAdminHandler(admin fiber.Router, svc service.SeasonService) {
	h := &SeasonHandler{service: svc}
	admin.Get("/season/month-starts", h.AdminMonthStarts)
	admin.Put("/season/month-starts", h.SetMonthStart)
	admin.Delete("/season/month-starts/:country/:year/:month", h.DeleteMonthStart)
	admin.Get("/season/zakat-fitr", h.AdminZakatFitr)
	admin.Put("/season/zakat-fitr", h.SetZakatFitr)
	admin.Delete("/season/zakat-fitr/:country", h.DeleteZakatFitr)
	admin.Get("/announcements", h.AdminAnnouncements)
	admin.Post("/announcements", h.CreateAnnouncement)
	admin.Delete("/announcements/:id", h.DeleteAnnouncement)
}

// GET /api/season/calendar?country=FR
func (h *SeasonHandler) Calendar(c *fiber.Ctx) error {
	cal, err := h.service.Calendar(c.Query("country"))
	if err != nil {
		return err
	}
	c.Set("Cache-Control", "public, max-age=600")
	return c.JSON(cal)
}

// GET /api/announcements?country=FR&lang=fr&after=12
func (h *SeasonHandler) Announcements(c *fiber.Ctx) error {
	list, err := h.service.Announcements(c.Query("country"), c.Query("lang"), c.QueryInt("after", 0))
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *SeasonHandler) AdminMonthStarts(c *fiber.Ctx) error {
	list, err := h.service.AdminMonthStarts()
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *SeasonHandler) SetMonthStart(c *fiber.Ctx) error {
	var m domain.HijriMonthStart
	if err := c.BodyParser(&m); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.SetMonthStart(&m); err != nil {
		return err
	}
	return c.JSON(m)
}

func (h *SeasonHandler) DeleteMonthStart(c *fiber.Ctx) error {
	year, err1 := c.ParamsInt("year")
	month, err2 := c.ParamsInt("month")
	if err1 != nil || err2 != nil {
		return apperror.BadRequest("invalid year or month")
	}
	if err := h.service.DeleteMonthStart(c.Params("country"), year, month); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *SeasonHandler) AdminZakatFitr(c *fiber.Ctx) error {
	list, err := h.service.AdminZakatFitr()
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *SeasonHandler) SetZakatFitr(c *fiber.Ctx) error {
	var z domain.ZakatFitr
	if err := c.BodyParser(&z); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.SetZakatFitr(&z); err != nil {
		return err
	}
	return c.JSON(z)
}

func (h *SeasonHandler) DeleteZakatFitr(c *fiber.Ctx) error {
	if err := h.service.DeleteZakatFitr(c.Params("country")); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *SeasonHandler) AdminAnnouncements(c *fiber.Ctx) error {
	list, err := h.service.AdminAnnouncements()
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *SeasonHandler) CreateAnnouncement(c *fiber.Ctx) error {
	var req struct {
		Title       string     `json:"title"`
		Body        string     `json:"body"`
		Lang        string     `json:"lang"`
		CountryCode string     `json:"country_code"`
		StartsAt    *time.Time `json:"starts_at"`
		EndsAt      *time.Time `json:"ends_at"`
	}
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	a := domain.Announcement{Title: req.Title, Body: req.Body, Lang: req.Lang, CountryCode: req.CountryCode, EndsAt: req.EndsAt}
	if req.StartsAt != nil {
		a.StartsAt = *req.StartsAt
	}
	userID, _ := GetUserID(c)
	if err := h.service.CreateAnnouncement(&a, userID); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(a)
}

func (h *SeasonHandler) DeleteAnnouncement(c *fiber.Ctx) error {
	id, err := c.ParamsInt("id")
	if err != nil {
		return apperror.BadRequest("invalid id")
	}
	if err := h.service.DeleteAnnouncement(id); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}
