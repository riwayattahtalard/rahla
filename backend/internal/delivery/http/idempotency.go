package http

import (
	"encoding/json"
	"math/rand/v2"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"

	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/gofiber/fiber/v2"
)

// Idempotency replays the first answer to a write sent again with the same
// Idempotency-Key (the app's outbox can't know whether an attempt arrived
// before the network dropped). Runs after JWTMiddleware; requests without
// the header pass through.
func Idempotency(repo domain.IdempotencyRepository) fiber.Handler {
	return func(c *fiber.Ctx) error {
		key := c.Get("Idempotency-Key")
		if key == "" || c.Method() == fiber.MethodGet || c.Method() == fiber.MethodHead {
			return c.Next()
		}
		if len(key) > 80 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"code": "BAD_REQUEST", "message": "Idempotency-Key is too long"})
		}
		userID, err := GetUserID(c)
		if err != nil {
			return c.Next()
		}
		if rand.IntN(200) == 0 { // now and then, forget old keys
			go func() {
				if err := repo.Prune(); err != nil {
					logger.Warn().Err(err).Msg("idempotency prune failed")
				}
			}()
		}

		claimed, status, body, err := repo.Begin(userID, key, c.Path())
		if err != nil {
			return err
		}
		if !claimed {
			if status == 0 {
				return c.Status(fiber.StatusConflict).JSON(fiber.Map{"code": "IN_PROGRESS", "message": "this request is still being processed"})
			}
			c.Set("Idempotent-Replay", "true")
			c.Set(fiber.HeaderContentType, fiber.MIMEApplicationJSON)
			return c.Status(status).Send(body)
		}

		err = c.Next()
		if err != nil {
			// The error handler writes the answer after us: an error the client
			// caused (4xx) stands and is replayed as is; ours (5xx) may be retried.
			if ae, ok := apperror.As(err); ok && ae.Status < 500 {
				body, _ := json.Marshal(ae)
				_ = repo.Finish(userID, key, ae.Status, body)
			} else {
				_ = repo.Release(userID, key)
			}
			return err
		}
		if code := c.Response().StatusCode(); code >= 500 {
			_ = repo.Release(userID, key)
		} else if ferr := repo.Finish(userID, key, code, append([]byte(nil), c.Response().Body()...)); ferr != nil {
			logger.Warn().Err(ferr).Msg("idempotency finish failed")
		}
		return nil
	}
}
