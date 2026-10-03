package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type SearchHandler struct {
	service service.SearchService
}

// NewSearchHandler: public (it only searches published content).
func NewSearchHandler(router fiber.Router, service service.SearchService) {
	handler := &SearchHandler{service: service}

	router.Get("/search", handler.Search)
}

func (h *SearchHandler) Search(c *fiber.Ctx) error {
	results, err := h.service.Search(c.Query("q"), c.Query("lang", "en"))
	if err != nil {
		return err
	}
	return c.JSON(results)
}
