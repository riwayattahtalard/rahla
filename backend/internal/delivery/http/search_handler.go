package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/domain"
)

type SearchHandler struct {
	useCase domain.SearchUseCase
}

func NewSearchHandler(router fiber.Router, useCase domain.SearchUseCase) {
	handler := &SearchHandler{useCase: useCase}
	
	router.Get("/search", handler.Search)
}

func (h *SearchHandler) Search(c *fiber.Ctx) error {
	query := c.Query("q")
	results, err := h.useCase.Search(query)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(results)
}
