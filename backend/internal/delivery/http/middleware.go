package http

import (
	"errors"
	"strconv"
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"

	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

// RequestLogger is a zerolog-based HTTP access logger that emits one structured
// log line per request, including method, path, status, latency, and request ID.
func RequestLogger() fiber.Handler {
	return func(c *fiber.Ctx) error {
		start := time.Now()
		err := c.Next()
		// Run the error handler now, so the logged status is the one sent to the
		// client (otherwise every failed request was logged as 200).
		if err != nil {
			if herr := c.App().ErrorHandler(c, err); herr != nil {
				_ = c.SendStatus(fiber.StatusInternalServerError)
			}
			err = nil
		}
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
		if err == nil && claims.IsRefresh() {
			err = errors.New("refresh token used as access token")
		}
		if err != nil {
			logger.Debug().Err(err).Str("request_id", c.GetRespHeader("X-Request-ID")).Msg("JWT verification failed")
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"code":    "UNAUTHORIZED",
				"message": "invalid or expired token",
			})
		}

		c.Locals("userID", claims.UserID.String())
		c.Locals("tokenVersion", claims.Version)
		c.Locals("sessionID", claims.Session())
		return c.Next()
	}
}

// OptionalJWT identifies the user when a valid access token is sent, and lets
// the request through either way: content routes (Quran text, audio, azkar,
// tafsir, search) are open to guests and personalised for signed-in users.
func OptionalJWT(secret string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		parts := strings.SplitN(c.Get("Authorization"), " ", 2)
		if len(parts) == 2 && parts[0] == "Bearer" {
			if claims, err := authutil.VerifyToken(parts[1], secret); err == nil && !claims.IsRefresh() {
				c.Locals("userID", claims.UserID.String())
				c.Locals("tokenVersion", claims.Version)
			}
		}
		return c.Next()
	}
}

// optionalUser is the signed-in user's id, or "" for a guest.
func optionalUser(c *fiber.Ctx) string {
	id, _ := GetUserID(c)
	return id
}

// AdminMiddleware rejects authenticated users who are not admins. It must run
// after JWTMiddleware. The flag is read from the database on every request so
// revoking admin rights (or the admin's sessions) takes effect immediately,
// without waiting for token expiry.
func AdminMiddleware(authRepo domain.AuthRepository) fiber.Handler {
	return func(c *fiber.Ctx) error {
		userIDStr, err := GetUserID(c)
		if err != nil {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"code":    "UNAUTHORIZED",
				"message": "missing user identity",
			})
		}
		userID, err := uuid.Parse(userIDStr)
		if err != nil {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"code":    "UNAUTHORIZED",
				"message": "invalid user identity",
			})
		}

		user, err := authRepo.GetByID(c.UserContext(), userID)
		version, _ := c.Locals("tokenVersion").(int)
		if err != nil || !user.IsAdmin || user.TokenVersion != version {
			logger.Warn().Str("user_id", userIDStr).Str("path", c.Path()).
				Str("request_id", c.GetRespHeader("X-Request-ID")).Msg("non-admin access to admin route denied")
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"code":    "FORBIDDEN",
				"message": "admin access required",
			})
		}
		return c.Next()
	}
}

// currentUser returns the authenticated user's id, or an Unauthorized
// apperror the global error handler turns into a 401. Handlers should use
// this instead of ignoring GetUserID's error.
func currentUser(c *fiber.Ctx) (string, error) {
	id, err := GetUserID(c)
	if err != nil {
		return "", apperror.Unauthorized("unauthorized")
	}
	return id, nil
}

// currentUserUUID is currentUser parsed as a UUID.
func currentUserUUID(c *fiber.Ctx) (uuid.UUID, error) {
	id, err := currentUser(c)
	if err != nil {
		return uuid.Nil, err
	}
	u, err := uuid.Parse(id)
	if err != nil {
		return uuid.Nil, apperror.Unauthorized("invalid user id")
	}
	return u, nil
}

// paramInt parses a numeric route parameter or returns a 400 apperror.
func paramInt(c *fiber.Ctx, name string) (int, error) {
	v, err := strconv.Atoi(c.Params(name))
	if err != nil {
		return 0, apperror.BadRequest("invalid " + name)
	}
	return v, nil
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

// occurredAt: when the user did what this request reports. The app's outbox
// sends actions made offline later, dated by X-Occurred-At (RFC 3339);
// clamped to the last two weeks. Now when absent.
func occurredAt(c *fiber.Ctx) time.Time {
	now := time.Now()
	t, err := time.Parse(time.RFC3339, c.Get("X-Occurred-At"))
	if err != nil {
		return now
	}
	return domain.ClampOccurredAt(t, now)
}
