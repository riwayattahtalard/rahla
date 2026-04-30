package http

import (
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/common/logger"
	"github.com/username/quarn-backend/internal/pkg/authutil"
)

// RequestLogger is a zerolog-based HTTP access logger that emits one structured
// log line per request, including method, path, status, latency, and request ID.
func RequestLogger() fiber.Handler {
	return func(c *fiber.Ctx) error {
		start := time.Now()
		err := c.Next()
		logger.Info().
			Str("method", c.Method()).
			Str("path", c.Path()).
			Int("status", c.Response().StatusCode()).
			Dur("latency_ms", time.Since(start)).
			Str("request_id", c.GetRespHeader("X-Request-ID")).
			Str("ip", c.IP()).
			Msg("request")
		return err
	}
}

func JWTMiddleware(secret string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		authHeader := c.Get("Authorization")
		if authHeader == "" {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"code":    "UNAUTHORIZED",
				"message": "missing authorization header",
			})
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"code":    "UNAUTHORIZED",
				"message": "invalid authorization format",
			})
		}

		claims, err := authutil.VerifyToken(parts[1], secret)
		if err != nil {
			logger.Debug().Err(err).Str("request_id", c.GetRespHeader("X-Request-ID")).Msg("JWT verification failed")
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"code":    "UNAUTHORIZED",
				"message": "invalid or expired token",
			})
		}

		c.Locals("userID", claims.UserID.String())
		return c.Next()
	}
}

// GetUserID safely extracts userID from Fiber context locals.
func GetUserID(c *fiber.Ctx) (string, error) {
	val := c.Locals("userID")
	if val == nil {
		return "", errors.New("userID not found in context")
	}
	id, ok := val.(string)
	if !ok || id == "" {
		return "", errors.New("userID has invalid type in context")
	}
	return id, nil
}
