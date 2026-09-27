package http

import (
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/gofiber/fiber/v2"
)

// NewGeoHandler registers the country / city lists used by the location
// pickers. Public (sign-up asks for the city before the account exists),
// static data: cacheable for a day. Rate limited: a city list can be large.
func NewGeoHandler(api fiber.Router, limiter fiber.Handler) {
	api.Get("/geo/countries", limiter, func(c *fiber.Ctx) error {
		c.Set(fiber.HeaderCacheControl, "public, max-age=86400")
		return c.JSON(domain.Countries())
	})
	api.Get("/geo/cities", limiter, func(c *fiber.Ctx) error {
		cities, ok := domain.CitiesOf(c.Query("country"))
		if !ok {
			return apperror.NotFound("unknown country")
		}
		c.Set(fiber.HeaderCacheControl, "public, max-age=86400")
		return c.JSON(cities)
	})
}
