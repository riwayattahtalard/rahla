package impl

import (
	"context"
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/google/uuid"
)

// The fake keeps sessions the way auth_repository.go's SQL does.

func (f *fakeAuthRepo) session(userID, id uuid.UUID) *domain.Session {
	s := f.sessions[id]
	if s == nil || s.UserID != userID || s.RevokedAt != nil || !s.ExpiresAt.After(time.Now()) {
		return nil
	}
	return s
}

func (f *fakeAuthRepo) CreateSession(_ context.Context, s *domain.Session) error {
	if f.sessions == nil {
		f.sessions = map[uuid.UUID]*domain.Session{}
	}
	now := time.Now()
	c := *s
	c.CreatedAt, c.LastUsedAt, c.RotatedAt = now, now, now
	f.sessions[s.ID] = &c
	return nil
}

func (f *fakeAuthRepo) GetSession(_ context.Context, id uuid.UUID) (*domain.Session, error) {
	if s := f.sessions[id]; s != nil {
		return s, nil
	}
	return nil, apperror.NotFound("session not found")
}

func (f *fakeAuthRepo) RotateSession(_ context.Context, userID, id uuid.UUID, oldHash, newHash string, expires time.Time, deviceName string) (bool, error) {
	s := f.session(userID, id)
	if s == nil || s.TokenHash != oldHash {
		return false, nil
	}
	if s.DeviceName == "" {
		s.DeviceName = deviceName
	}
	prev := s.TokenHash
	s.PreviousHash, s.TokenHash, s.RotatedAt, s.LastUsedAt, s.ExpiresAt = &prev, newHash, time.Now(), time.Now(), expires
	return true, nil
}

func (f *fakeAuthRepo) RotateSessionAgain(_ context.Context, userID, id uuid.UUID, previousHash, newHash string, expires, since time.Time) (bool, error) {
	s := f.session(userID, id)
	if s == nil || s.PreviousHash == nil || *s.PreviousHash != previousHash || !s.RotatedAt.After(since) {
		return false, nil
	}
	s.TokenHash, s.LastUsedAt, s.ExpiresAt = newHash, time.Now(), expires
	return true, nil
}

func (f *fakeAuthRepo) RevokeSession(_ context.Context, userID, id uuid.UUID) (bool, error) {
	s := f.session(userID, id)
	if s == nil {
		return false, nil
	}
	now := time.Now()
	s.RevokedAt = &now
	return true, nil
}

func (f *fakeAuthRepo) ListSessions(_ context.Context, userID uuid.UUID) ([]domain.Session, error) {
	out := []domain.Session{}
	for id := range f.sessions {
		if s := f.session(userID, id); s != nil {
			out = append(out, *s)
		}
	}
	return out, nil
}

func (f *fakeAuthRepo) closeAll(userID uuid.UUID) {
	for id := range f.sessions {
		f.RevokeSession(context.Background(), userID, id)
	}
}

func signIn(t *testing.T, svc service.AuthService, device string) *domain.TokenResponse {
	t.Helper()
	res, err := svc.Login(service.WithDeviceName(context.Background(), device), "amina@example.com", "correct-pass")
	if err != nil {
		t.Fatalf("login: %v", err)
	}
	return res
}

func sessionOf(t *testing.T, token string) uuid.UUID {
	t.Helper()
	c, err := authutil.VerifyToken(token, testJWT.Secret)
	if err != nil {
		t.Fatal(err)
	}
	return c.Session()
}

func TestLoginOpensASessionPerDevice(t *testing.T) {
	repo, id := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	phone := signIn(t, svc, "Pixel 7 · Android")
	signIn(t, svc, "  Admin\npanel  ")

	sid := sessionOf(t, phone.AccessToken)
	if sid == uuid.Nil || sessionOf(t, phone.RefreshToken) != sid {
		t.Fatal("both tokens carry the session id")
	}
	list, _ := svc.ListSessions(context.Background(), id, sid)
	if len(list) != 2 {
		t.Fatalf("want 2 sessions, got %d", len(list))
	}
	names := map[string]bool{}
	for _, s := range list {
		names[s.DeviceName] = true
		if s.Current != (s.ID == sid) {
			t.Fatal("only the request's session is current")
		}
	}
	if !names["Pixel 7 · Android"] || !names["Admin panel"] {
		t.Fatalf("device names (cleaned): %v", names)
	}
	if s := repo.sessions[sid]; s.TokenHash != authutil.HashToken(phone.RefreshToken) {
		t.Fatal("only the hash of the refresh token is kept")
	}
}

func TestRefreshRotatesAndDetectsReuse(t *testing.T) {
	repo, _ := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	ctx := context.Background()
	first := signIn(t, svc, "phone")

	second, err := svc.Refresh(ctx, first.RefreshToken)
	if err != nil {
		t.Fatal(err)
	}
	if second.RefreshToken == first.RefreshToken || sessionOf(t, second.RefreshToken) != sessionOf(t, first.RefreshToken) {
		t.Fatal("a new refresh token, same session")
	}

	// The answer was lost: the phone retries with the old token, within the grace period.
	retried, err := svc.Refresh(ctx, first.RefreshToken)
	if err != nil {
		t.Fatalf("retry within grace: %v", err)
	}
	if _, err := svc.Refresh(ctx, retried.RefreshToken); err != nil {
		t.Fatalf("the retried token works: %v", err)
	}

	// Later, the first token shows up again: a copy. The session ends.
	sid := sessionOf(t, first.RefreshToken)
	old := time.Now().Add(-refreshGrace - time.Minute)
	repo.sessions[sid].RotatedAt = old
	if _, err := svc.Refresh(ctx, first.RefreshToken); status(err) != 401 {
		t.Fatalf("reused token: want 401, got %v", err)
	}
	if repo.sessions[sid].RevokedAt == nil {
		t.Fatal("reuse closes the session")
	}
}

func TestReuseOfAnOlderTokenClosesTheSession(t *testing.T) {
	repo, _ := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	ctx := context.Background()
	t1 := signIn(t, svc, "phone")
	t2, _ := svc.Refresh(ctx, t1.RefreshToken)
	t3, err := svc.Refresh(ctx, t2.RefreshToken)
	if err != nil {
		t.Fatal(err)
	}
	// t1 is two renewals old: not the previous token any more.
	if _, err := svc.Refresh(ctx, t1.RefreshToken); status(err) != 401 {
		t.Fatalf("want 401, got %v", err)
	}
	if _, err := svc.Refresh(ctx, t3.RefreshToken); status(err) != 401 {
		t.Fatalf("the holder of the current token is signed out too, got %v", err)
	}
}

func TestLogoutAndRevokeOneDevice(t *testing.T) {
	repo, id := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	ctx := context.Background()
	phone := signIn(t, svc, "phone")
	tablet := signIn(t, svc, "tablet")

	if err := svc.Logout(ctx, phone.RefreshToken); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Refresh(ctx, phone.RefreshToken); status(err) != 401 {
		t.Fatalf("signed-out device can't renew, got %v", err)
	}
	if err := svc.Logout(ctx, "garbage"); err != nil {
		t.Fatalf("logout never fails: %v", err)
	}

	if err := svc.RevokeSession(ctx, uuid.New(), sessionOf(t, tablet.RefreshToken)); status(err) != 404 {
		t.Fatalf("another user's session: want 404, got %v", err)
	}
	if err := svc.RevokeSession(ctx, id, sessionOf(t, tablet.RefreshToken)); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Refresh(ctx, tablet.RefreshToken); status(err) != 401 {
		t.Fatalf("revoked device can't renew, got %v", err)
	}
	if list, _ := svc.ListSessions(ctx, id, uuid.Nil); len(list) != 0 {
		t.Fatalf("no device left, got %d", len(list))
	}
}

func TestTokensFromBeforeSessionsGetOne(t *testing.T) {
	repo, id := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	_, legacy, _ := authutil.GenerateTokens(id, 0, uuid.Nil, testJWT)

	res, err := svc.Refresh(context.Background(), legacy)
	if err != nil {
		t.Fatal(err)
	}
	if sessionOf(t, res.RefreshToken) == uuid.Nil || len(repo.sessions) != 1 {
		t.Fatal("the device now has a session")
	}
}

func TestAnUnnamedSessionGetsTheDeviceNameOnRenewal(t *testing.T) {
	repo, _ := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	first := signIn(t, svc, "")
	if _, err := svc.Refresh(service.WithDeviceName(context.Background(), "Redmi · Android"), first.RefreshToken); err != nil {
		t.Fatal(err)
	}
	if got := repo.sessions[sessionOf(t, first.RefreshToken)].DeviceName; got != "Redmi · Android" {
		t.Fatalf("device name: %q", got)
	}
}
