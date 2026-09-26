package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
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
		return err
	}
	return c.JSON(results)
}
