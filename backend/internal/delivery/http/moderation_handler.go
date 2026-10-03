package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type ModerationHandler struct {
	svc service.ModerationService
}

// NewModerationHandler: reporting and deleting reflections, blocking users.
func NewModerationHandler(router fiber.Router, svc service.ModerationService) {
	h := &ModerationHandler{svc: svc}
	router.Post("/circles/:id/reflections/:rid/report", h.Report)
	router.Delete("/circles/:id/reflections/:rid", h.DeleteReflection)
	router.Get("/blocks", h.ListBlocked)
	router.Post("/blocks", h.Block)
	router.Delete("/blocks/:uid", h.Unblock)
}

// NewModerationAdminHandler: the review queue (admin group).
func NewModerationAdminHandler(admin fiber.Router, svc service.ModerationService) {
	h := &ModerationHandler{svc: svc}
	admin.Get("/reports", h.OpenReports)
	admin.Post("/reports/:rid/resolve", h.Resolve)
}

func (h *ModerationHandler) Report(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var req struct {
		Reason string `json:"reason"`
	}
	if len(c.Body()) > 0 {
		if err := c.BodyParser(&req); err != nil {
			return apperror.BadRequest("invalid request body")
		}
	}
	if err := h.svc.ReportReflection(userID, c.Params("id"), c.Params("rid"), req.Reason); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *ModerationHandler) DeleteReflection(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	if err := h.svc.DeleteReflection(userID, c.Params("id"), c.Params("rid")); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *ModerationHandler) ListBlocked(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	list, err := h.svc.ListBlocked(userID)
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *ModerationHandler) Block(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	var req struct {
		UserID string `json:"user_id"`
	}
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.svc.Block(userID, req.UserID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *ModerationHandler) Unblock(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	if err := h.svc.Unblock(userID, c.Params("uid")); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *ModerationHandler) OpenReports(c *fiber.Ctx) error {
	list, err := h.svc.OpenReports()
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *ModerationHandler) Resolve(c *fiber.Ctx) error {
	var req struct {
		Action string `json:"action"`
	}
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.svc.ResolveReports(c.Params("rid"), req.Action); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}
