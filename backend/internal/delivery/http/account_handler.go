package http

import (
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

// NewAccountHandler registers GET /account/export: the signed-in user's data
// as a JSON file (GDPR right of access and portability).
func NewAccountHandler(router fiber.Router, svc service.ExportService, limiter fiber.Handler) {
	router.Get("/account/export", limiter, func(c *fiber.Ctx) error {
		userID, err := currentUser(c)
		if err != nil {
			return err
		}
		export, err := svc.Export(userID)
		if err != nil {
			return err
		}
		c.Set(fiber.HeaderContentDisposition, fmt.Sprintf(`attachment; filename="quarn-data-%s.json"`, time.Now().UTC().Format("2006-01-02")))
		c.Set(fiber.HeaderCacheControl, "no-store")
		return c.JSON(export)
	})
}
