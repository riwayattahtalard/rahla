package impl

import (
	"context"
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/google/uuid"
)

type fakeAuthRepo struct {
	domain.AuthRepository
	users   map[uuid.UUID]*domain.User
	deleted []uuid.UUID
}

func (f *fakeAuthRepo) GetByID(_ context.Context, id uuid.UUID) (*domain.User, error) {
	if u, ok := f.users[id]; ok {
		return u, nil
	}
	return nil, apperror.NotFound("user not found")
}

func (f *fakeAuthRepo) Delete(_ context.Context, id uuid.UUID) error {
	delete(f.users, id)
	f.deleted = append(f.deleted, id)
	return nil
}

var testJWT = authutil.JWTConfig{Secret: "s", AccessExpiry: time.Hour, RefreshExpiry: time.Hour}

func newAuthFixture(t *testing.T) (*fakeAuthRepo, uuid.UUID) {
	t.Helper()
	hash, err := authutil.HashPassword("correct-pass")
	if err != nil {
		t.Fatal(err)
	}
	id := uuid.New()
	return &fakeAuthRepo{users: map[uuid.UUID]*domain.User{id: {ID: id, Password: hash}}}, id
}

func status(err error) int {
	if ae, ok := apperror.As(err); ok {
		return ae.Status
	}
	return 0
}

func TestRefreshRotatesTokens(t *testing.T) {
	repo, id := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	access, refresh, _ := authutil.GenerateTokens(id, testJWT)

	res, err := svc.Refresh(context.Background(), refresh)
	if err != nil {
		t.Fatalf("refresh: %v", err)
	}
	if c, err := authutil.VerifyToken(res.AccessToken, "s"); err != nil || c.IsRefresh() || c.UserID != id {
		t.Fatalf("new access token invalid: %v", err)
	}
	if _, err := svc.Refresh(context.Background(), access); status(err) != 401 {
		t.Fatalf("access token must not refresh, got %v", err)
	}
	if _, err := svc.Refresh(context.Background(), "garbage"); status(err) != 401 {
		t.Fatalf("garbage must not refresh, got %v", err)
	}
}

func TestRefreshFailsForDeletedUser(t *testing.T) {
	repo, id := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	_, refresh, _ := authutil.GenerateTokens(id, testJWT)
	delete(repo.users, id)
	if _, err := svc.Refresh(context.Background(), refresh); status(err) != 401 {
		t.Fatalf("deleted user must not refresh, got %v", err)
	}
}

func TestDeleteAccountRequiresPassword(t *testing.T) {
	repo, id := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)

	if err := svc.DeleteAccount(context.Background(), id, "wrong"); status(err) != 401 {
		t.Fatalf("wrong password: want 401, got %v", err)
	}
	if len(repo.deleted) != 0 {
		t.Fatal("account deleted despite wrong password")
	}
	if err := svc.DeleteAccount(context.Background(), id, "correct-pass"); err != nil {
		t.Fatalf("delete: %v", err)
	}
	if len(repo.deleted) != 1 || repo.deleted[0] != id {
		t.Fatalf("expected user %s deleted, got %v", id, repo.deleted)
	}
}
