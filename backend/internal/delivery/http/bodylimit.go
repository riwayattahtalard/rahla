package http

import (
	"io"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/gofiber/fiber/v2"
)

// BodySizeLimit refuses request bodies over max bytes, or over the size
// allowed for the path in larger (uploads). The server must run with
// StreamRequestBody: bodies bigger than its BodyLimit are then not read before
// the handlers, so a 200 MB body is refused here without being loaded, and
// only an admin (checked by the next middleware) can make the upload route
// read one. Chunked bodies have no announced length: they are read here, up to
// the limit, or refused (411) on routes whose limit is too big to buffer.
const maxBufferedChunked = 16 << 20

func BodySizeLimit(max int, larger map[string]int) fiber.Handler {
	tooLarge := apperror.New(fiber.StatusRequestEntityTooLarge, "TOO_LARGE", "request body is too large")
	return func(c *fiber.Ctx) error {
		limit, upload := larger[c.Path()]
		if !upload {
			limit = max
		}
		n := c.Request().Header.ContentLength()
		if n > limit {
			// The unread body is still on the wire: close the connection after
			// answering rather than parse it as the next request.
			c.Context().SetConnectionClose()
			return tooLarge
		}
		if n < 0 && c.Request().IsBodyStream() {
			if limit > maxBufferedChunked {
				c.Context().SetConnectionClose()
				return apperror.New(fiber.StatusLengthRequired, "LENGTH_REQUIRED", "Content-Length is required for this upload")
			}
			body, err := io.ReadAll(io.LimitReader(c.Context().RequestBodyStream(), int64(limit)+1))
			if err != nil {
				return apperror.BadRequest("could not read the request body")
			}
			if len(body) > limit {
				c.Context().SetConnectionClose()
				return tooLarge
			}
			c.Request().SetBody(body)
		}
		return c.Next()
	}
}
