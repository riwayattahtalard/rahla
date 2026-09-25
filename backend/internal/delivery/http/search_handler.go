package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type SearchHandler struct {
	service service.SearchService
}

func NewSearchHandler(router fiber.Router, service service.SearchService) {
	handler := &SearchHandler{service: service}
	
	router.Get("/search", handler.Search)
}

func (h *SearchHandler) Search(c *fiber.Ctx) error {
	query := c.Query("q")
	results, err := h.service.Search(query)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(results)
}
