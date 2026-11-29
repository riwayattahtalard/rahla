package app

import (
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/gofiber/fiber/v2"
)

func webAppFixture(t *testing.T) *fiber.App {
	t.Helper()
	dir := t.TempDir()
	write := func(name, body string) {
		path := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("index.html", "<html>app</html>")
	write("manifest.json", `{"name":"Rahla"}`)
	write("_expo/static/js/web/index-abc.js", "bundle")

	app := fiber.New()
	app.Get("/api/ping", func(c *fiber.Ctx) error { return c.SendString("pong") })
	serveWebApp(app, dir)
	return app
}

func get(t *testing.T, app *fiber.App, method, path string) (int, string, *httptest.ResponseRecorder) {
	t.Helper()
	resp, err := app.Test(httptest.NewRequest(method, path, nil))
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(resp.Body)
	rec := httptest.NewRecorder()
	for k, v := range resp.Header {
		rec.Header()[k] = v
	}
	return resp.StatusCode, string(body), rec
}

func TestWebAppServesPagesFilesAndLeavesTheAPI(t *testing.T) {
	app := webAppFixture(t)

	cases := []struct {
		path, wantBody string
		wantStatus     int
	}{
		{"/", "<html>app</html>", 200},
		{"/quran/surah/2", "<html>app</html>", 200}, // a reloaded page opens the app
		{"/manifest.json", `{"name":"Rahla"}`, 200},
		{"/_expo/static/js/web/index-abc.js", "bundle", 200},
		{"/api/ping", "pong", 200},
	}
	for _, tc := range cases {
		status, body, _ := get(t, app, "GET", tc.path)
		if status != tc.wantStatus || body != tc.wantBody {
			t.Errorf("GET %s = %d %q, want %d %q", tc.path, status, body, tc.wantStatus, tc.wantBody)
		}
	}

	// Unknown API routes and the API's file trees are never answered with the app.
	for _, path := range []string{"/api/nope", "/api", "/static/x.mp3", "/uploads/x.png", "/_expo/missing.js"} {
		if status, body, _ := get(t, app, "GET", path); status != 404 || strings.Contains(body, "app</html>") {
			t.Errorf("GET %s = %d %q, want a 404 without the app", path, status, body)
		}
	}
	if status, body, _ := get(t, app, "POST", "/quran"); status != 405 && status != 404 || strings.Contains(body, "app</html>") {
		t.Errorf("POST /quran = %d %q, want no app", status, body)
	}
}

func TestWebAppPagesHaveTheirOwnPolicy(t *testing.T) {
	app := webAppFixture(t)
	_, _, rec := get(t, app, "GET", "/prayer")
	if csp := rec.Header().Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'self'") {
		t.Errorf("CSP = %q, want the web app's policy", csp)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-cache" {
		t.Errorf("index Cache-Control = %q, want no-cache", cc)
	}
}

func TestWebAppWithoutABuildServesNothing(t *testing.T) {
	app := fiber.New()
	serveWebApp(app, t.TempDir())
	resp, err := app.Test(httptest.NewRequest("GET", "/", nil))
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != 404 {
		t.Errorf("GET / = %d, want 404 when WEB_DIR has no build", resp.StatusCode)
	}
}
