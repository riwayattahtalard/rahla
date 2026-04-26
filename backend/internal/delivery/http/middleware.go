package http

import (
	"errors"
	"log"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/pkg/authutil"
)

func JWTMiddleware(secret string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		authHeader := c.Get("Authorization")
		if authHeader == "" {
			log.Printf("[DEBUG] JWTMiddleware: Missing Authorization header")
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "missing authorization header",
			})
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			log.Printf("[DEBUG] JWTMiddleware: Invalid Authorization format: %s", authHeader)
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "invalid authorization format",
			})
		}

		claims, err := authutil.VerifyToken(parts[1], secret)
		if err != nil {
			log.Printf("[ERROR] JWTMiddleware: JWT Verification failed: %v", err)
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "invalid or expired token",
			})
		}

		// Store user ID in context for subsequent handlers
		c.Locals("userID", claims.UserID.String())
		log.Printf("[DEBUG] JWTMiddleware: Authenticated User: %s", claims.UserID.String())
		return c.Next()
	}
}

// GetUserID safely extracts userID from Fiber context locals.
// Returns an error instead of panicking if the value is missing or wrong type.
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
