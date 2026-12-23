package app

import (
	"strings"

	"github.com/gofiber/fiber/v2"
)

// androidPackage is the app's id on Google Play (mobile/app.json).
const androidPackage = "app.rahla"

// serveAssetLinks publishes /.well-known/assetlinks.json: Android checks it
// before opening links to this server (an invite to a circle, a surah) in
// the installed app instead of the browser. fingerprints are the SHA-256 of
// the signing certificates, one per key (EAS and Google Play app signing).
// None: the file is not served and links open the web version.
func serveAssetLinks(app *fiber.App, fingerprints []string) {
	var certs []string
	for _, f := range fingerprints {
		if f = strings.ToUpper(strings.TrimSpace(f)); f != "" {
			certs = append(certs, f)
		}
	}
	if len(certs) == 0 {
		return
	}
	body := []fiber.Map{{
		"relation": []string{"delegate_permission/common.handle_all_urls"},
		"target": fiber.Map{
			"namespace":                "android_app",
			"package_name":             androidPackage,
			"sha256_cert_fingerprints": certs,
		},
	}}
	app.Get("/.well-known/assetlinks.json", func(c *fiber.Ctx) error {
		c.Set(fiber.HeaderCacheControl, "public, max-age=3600")
		return c.JSON(body)
	})
}
