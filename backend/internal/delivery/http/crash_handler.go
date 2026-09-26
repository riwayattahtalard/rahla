package http

import (
	"strings"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/gofiber/fiber/v2"
)

type CrashHandler struct {
	repo   domain.CrashRepository
	secret string
}

// NewCrashHandler registers POST /api/telemetry/crash. It is public (crashes
// can happen before sign-in) but rate limited, and must be registered before
// the JWT-protected group. The user is attached when a valid token is sent.
func NewCrashHandler(api fiber.Router, repo domain.CrashRepository, secret string, limiter fiber.Handler) {
	h := &CrashHandler{repo: repo, secret: secret}
	api.Post("/telemetry/crash", limiter, h.Report)
}

// NewCrashAdminHandler lists and resolves crash groups (admin group).
func NewCrashAdminHandler(admin fiber.Router, repo domain.CrashRepository) {
	h := &CrashHandler{repo: repo}
	admin.Get("/crashes", h.List)
	admin.Post("/crashes/:id/resolve", h.Resolve)
}

func clip(s string, n int) string {
	if len(s) > n {
		return s[:n]
	}
	return s
}

func (h *CrashHandler) Report(c *fiber.Ctx) error {
	var req struct {
		Message    string `json:"message"`
		Stack      string `json:"stack"`
		Platform   string `json:"platform"`
		AppVersion string `json:"app_version"`
		IsFatal    bool   `json:"is_fatal"`
		Context    any    `json:"context"`
	}
	if err := c.BodyParser(&req); err != nil || strings.TrimSpace(req.Message) == "" {
		return apperror.BadRequest("message is required")
	}
	report := &domain.CrashReport{
		Message:    clip(req.Message, 1000),
		Stack:      clip(req.Stack, 8000),
		Platform:   clip(req.Platform, 20),
		AppVersion: clip(req.AppVersion, 40),
		IsFatal:    req.IsFatal,
	}
	if req.Context != nil {
		if b, err := c.App().Config().JSONEncoder(req.Context); err == nil && len(b) <= 4000 {
			report.Context = string(b)
		}
	}
	userID := ""
	if parts := strings.SplitN(c.Get("Authorization"), " ", 2); len(parts) == 2 {
		if claims, err := authutil.VerifyToken(parts[1], h.secret); err == nil && !claims.IsRefresh() {
			userID = claims.UserID.String()
		}
	}
	if err := h.repo.Record(report, domain.CrashFingerprint(report.Message, report.Stack, report.Platform), userID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusAccepted)
}

func (h *CrashHandler) List(c *fiber.Ctx) error {
	list, err := h.repo.List(c.QueryBool("resolved", false), 200)
	if err != nil {
		return err
	}
	return c.JSON(list)
}

func (h *CrashHandler) Resolve(c *fiber.Ctx) error {
	id, err := c.ParamsInt("id")
	if err != nil {
		return apperror.BadRequest("invalid id")
	}
	if err := h.repo.Resolve(id); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}
