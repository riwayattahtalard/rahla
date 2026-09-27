package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

// NewInsightsAdminHandler registers GET /admin/insights (Path & kids analytics).
func NewInsightsAdminHandler(admin fiber.Router, svc service.InsightsService) {
	admin.Get("/insights", func(c *fiber.Ctx) error {
		in, err := svc.Insights()
		if err != nil {
			return err
		}
		return c.JSON(in)
	})
}
