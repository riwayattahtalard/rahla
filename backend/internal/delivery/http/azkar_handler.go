package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type AzkarHandler struct {
	service service.AzkarService
}

// NewAzkarPublicHandler: the adhkar, public (with the user's streak and
// favourites when signed in).
func NewAzkarPublicHandler(public fiber.Router, service service.AzkarService) {
	handler := &AzkarHandler{service: service}
	public.Get("/azkar", handler.GetAzkar)
}

// NewAzkarHandler: completing a list, favourites and progress (an account is needed).
func NewAzkarHandler(router fiber.Router, service service.AzkarService) {
	handler := &AzkarHandler{service: service}

	azkar := router.Group("/azkar")
	azkar.Post("/complete", handler.CompleteAzkar)
	azkar.Post("/favorite", handler.ToggleFavorite)
	azkar.Get("/favorites", handler.GetFavorites)
	azkar.Post("/progress", handler.UpdateProgress)
}

func (h *AzkarHandler) GetAzkar(c *fiber.Ctx) error {
	categories, streak, err := h.service.GetAzkar(optionalUser(c))
	if err != nil {
		return err
	}

	return c.JSON(fiber.Map{
		"categories": categories,
		"streak":     streak,
	})
}

func (h *AzkarHandler) CompleteAzkar(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}

	var body struct {
		CategoryID string `json:"category_id"`
	}
	if len(c.Body()) > 0 {
		if err := c.BodyParser(&body); err != nil {
			return apperror.BadRequest("invalid request body")
		}
	}
	if len(body.CategoryID) > 100 {
		return apperror.BadRequest("invalid category_id")
	}
	streak, err := h.service.CompleteAzkar(userID, body.CategoryID, occurredAt(c))
	if err != nil {
		return err
	}

	return c.JSON(streak)
}

func (h *AzkarHandler) ToggleFavorite(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}

	payload := struct {
		AzkarID string `json:"azkar_id"`
	}{}
	if err := c.BodyParser(&payload); err != nil {
		return err
	}

	isFavorite, err := h.service.ToggleFavorite(userID, payload.AzkarID)
	if err != nil {
		return err
	}

	return c.JSON(fiber.Map{
		"is_favorite": isFavorite,
	})
}

func (h *AzkarHandler) GetFavorites(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}

	favorites, err := h.service.GetFavorites(userID)
	if err != nil {
		return err
	}

	return c.JSON(favorites)
}

func (h *AzkarHandler) UpdateProgress(c *fiber.Ctx) error {
	userID, uerr := currentUser(c)
	if uerr != nil {
		return uerr
	}

	payload := struct {
		AzkarID string `json:"azkar_id"`
		Index   int    `json:"index"`
	}{}
	if err := c.BodyParser(&payload); err != nil {
		return err
	}

	err := h.service.UpdateProgressIndex(userID, payload.AzkarID, payload.Index)
	if err != nil {
		return err
	}

	return c.SendStatus(fiber.StatusOK)
}
