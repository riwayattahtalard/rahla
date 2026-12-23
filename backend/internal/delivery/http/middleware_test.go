package http

import (
	"context"
	"errors"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

const testSecret = "test-secret"

// fakeAuthRepo serves users from a map; only GetByID is used by the middleware.
type fakeAuthRepo struct {
	domain.AuthRepository
	users map[uuid.UUID]*domain.User
}

func (f *fakeAuthRepo) GetByID(_ context.Context, id uuid.UUID) (*domain.User, error) {
	if u, ok := f.users[id]; ok {
		return u, nil
	}
	return nil, apperror.NotFound("user not found")
}

func newAdminApp(repo domain.AuthRepository) *fiber.App {
	app := fiber.New()
	app.Get("/admin/ping", JWTMiddleware(testSecret), AdminMiddleware(repo), func(c *fiber.Ctx) error {
		return c.SendString("ok")
	})
	return app
}

func tokenFor(t *testing.T, id uuid.UUID, secret string) string {
	t.Helper()
	access, _, err := authutil.GenerateTokens(id, 0, uuid.Nil, authutil.JWTConfig{
		Secret: secret, AccessExpiry: time.Hour, RefreshExpiry: time.Hour,
	})
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	return access
}

func refreshFor(t *testing.T, id uuid.UUID) string {
	t.Helper()
	_, refresh, err := authutil.GenerateTokens(id, 0, uuid.Nil, authutil.JWTConfig{
		Secret: testSecret, AccessExpiry: time.Hour, RefreshExpiry: time.Hour,
	})
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	return refresh
}

func TestAdminRoutes(t *testing.T) {
	adminID, userID, ghostID := uuid.New(), uuid.New(), uuid.New()
	repo := &fakeAuthRepo{users: map[uuid.UUID]*domain.User{
		adminID: {ID: adminID, IsAdmin: true},
		userID:  {ID: userID, IsAdmin: false},
	}}
	app := newAdminApp(repo)

	cases := []struct {
		name   string
		auth   string
		status int
	}{
		{"no token", "", fiber.StatusUnauthorized},
		{"malformed header", "Token abc", fiber.StatusUnauthorized},
		{"wrong secret", "Bearer " + tokenFor(t, adminID, "other-secret"), fiber.StatusUnauthorized},
		{"regular user", "Bearer " + tokenFor(t, userID, testSecret), fiber.StatusForbidden},
		{"deleted user", "Bearer " + tokenFor(t, ghostID, testSecret), fiber.StatusForbidden},
		{"admin", "Bearer " + tokenFor(t, adminID, testSecret), fiber.StatusOK},
		{"refresh token as access", "Bearer " + refreshFor(t, adminID), fiber.StatusUnauthorized},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "/admin/ping", nil)
			if tc.auth != "" {
				req.Header.Set("Authorization", tc.auth)
			}
			resp, err := app.Test(req)
			if err != nil {
				t.Fatalf("request: %v", err)
			}
			if resp.StatusCode != tc.status {
				t.Fatalf("status = %d, want %d", resp.StatusCode, tc.status)
			}
		})
	}
}

func TestAdminRevocationIsImmediate(t *testing.T) {
	id := uuid.New()
	user := &domain.User{ID: id, IsAdmin: true}
	app := newAdminApp(&fakeAuthRepo{users: map[uuid.UUID]*domain.User{id: user}})
	token := "Bearer " + tokenFor(t, id, testSecret)

	do := func() int {
		req := httptest.NewRequest("GET", "/admin/ping", nil)
		req.Header.Set("Authorization", token)
		resp, err := app.Test(req)
		if err != nil {
			t.Fatalf("request: %v", err)
		}
		return resp.StatusCode
	}
	if got := do(); got != fiber.StatusOK {
		t.Fatalf("before revoke: status = %d, want 200", got)
	}
	user.IsAdmin = false
	if got := do(); got != fiber.StatusForbidden {
		t.Fatalf("after revoke: status = %d, want 403 with the same token", got)
	}
}

func TestAdminSessionRevocationIsImmediate(t *testing.T) {
	id := uuid.New()
	user := &domain.User{ID: id, IsAdmin: true}
	app := newAdminApp(&fakeAuthRepo{users: map[uuid.UUID]*domain.User{id: user}})
	req := httptest.NewRequest("GET", "/admin/ping", nil)
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, id, testSecret))

	user.TokenVersion = 1 // "sign out everywhere" or a password reset
	resp, err := app.Test(req)
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != fiber.StatusForbidden {
		t.Fatalf("token from a revoked session: status = %d, want 403", resp.StatusCode)
	}
}

func TestRequestLoggerSeesTheRealErrorStatus(t *testing.T) {
	calls := 0
	app := fiber.New(fiber.Config{ErrorHandler: func(c *fiber.Ctx, err error) error {
		calls++
		return c.Status(fiber.StatusNotFound).SendString(err.Error())
	}})
	app.Use(RequestLogger())
	app.Get("/x", func(c *fiber.Ctx) error { return errors.New("nope") })

	resp, err := app.Test(httptest.NewRequest("GET", "/x", nil))
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != fiber.StatusNotFound || calls != 1 {
		t.Fatalf("status %d, error handler calls %d: want 404 and one call", resp.StatusCode, calls)
	}
}
