package app

import (
	"os"
	"path/filepath"
	"strings"

	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/gofiber/fiber/v2"
)

// webAppCSP replaces the API's "default-src 'none'" on the web app's pages:
// its own scripts, styles injected by react-native-web, recitations streamed
// from quranicaudio (or any HTTPS audio host a reciter uses), and the
// microphone recordings it plays back (blob:).
const webAppCSP = "default-src 'self'; " +
	"script-src 'self'; " +
	"style-src 'self' 'unsafe-inline'; " +
	"img-src 'self' data: blob: https:; " +
	"media-src 'self' data: blob: https:; " +
	"font-src 'self' data:; " +
	"connect-src 'self' https:; " +
	"manifest-src 'self'; " +
	"object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"

// serveWebApp publishes the web build of the app (mobile/, `npm run
// build:web`) from dir, on the API's own origin: no CORS, one deployment.
// Paths that are not files get index.html, so a reloaded or shared page
// (/quran/surah/2) opens in the app. /api, /static and /uploads are never
// answered with the app.
func serveWebApp(app *fiber.App, dir string) {
	index := filepath.Join(dir, "index.html")
	if _, err := os.Stat(index); err != nil {
		logger.Warn().Str("dir", dir).Msg("WEB_DIR has no index.html: the web app is not served")
		return
	}

	headers := func(c *fiber.Ctx) {
		c.Set(fiber.HeaderContentSecurityPolicy, webAppCSP)
	}

	// Bundles and fonts carry a content hash in their name: cached for good.
	app.Static("/_expo", filepath.Join(dir, "_expo"), fiber.Static{
		Compress: true, MaxAge: 365 * 24 * 3600,
		ModifyResponse: func(c *fiber.Ctx) error { headers(c); return nil },
	})
	app.Static("/assets", filepath.Join(dir, "assets"), fiber.Static{
		Compress: true, MaxAge: 365 * 24 * 3600,
		ModifyResponse: func(c *fiber.Ctx) error { headers(c); return nil },
	})

	app.Use(func(c *fiber.Ctx) error {
		path := c.Path()
		if (c.Method() != fiber.MethodGet && c.Method() != fiber.MethodHead) ||
			path == "/api" || strings.HasPrefix(path, "/api/") ||
			strings.HasPrefix(path, "/static/") || strings.HasPrefix(path, "/uploads/") ||
			strings.HasPrefix(path, "/_expo/") || strings.HasPrefix(path, "/assets/") {
			return c.Next()
		}
		headers(c)
		// Top-level files (favicon, manifest, icons); anything else is a page.
		if name := strings.TrimPrefix(path, "/"); name != "" && !strings.Contains(name, "/") && name != "index.html" {
			file := filepath.Join(dir, name)
			if info, err := os.Stat(file); err == nil && !info.IsDir() {
				c.Set(fiber.HeaderCacheControl, "public, max-age=3600")
				return c.SendFile(file, true)
			}
		}
		// The page itself is never cached: a deployment is seen on the next visit.
		c.Set(fiber.HeaderCacheControl, "no-cache")
		return c.SendFile(index, true)
	})
	logger.Info().Str("dir", dir).Msg("serving the web app")
}
