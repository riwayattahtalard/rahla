package impl

import (
	"context"
	"fmt"
	"strings"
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
	verify  map[uuid.UUID]*fakeVerify
}

// fakeVerify is the pending email verification code of a user.
type fakeVerify struct {
	hash     string
	expiry   time.Time
	attempts int
}

func (f *fakeAuthRepo) Create(_ context.Context, u *domain.User) error {
	f.users[u.ID] = u
	return nil
}

func (f *fakeAuthRepo) SetVerifyCode(_ context.Context, id uuid.UUID, hash string, ttl, cooldown time.Duration) (bool, error) {
	if f.users[id].EmailVerified {
		return false, nil
	}
	if f.verify == nil {
		f.verify = map[uuid.UUID]*fakeVerify{}
	}
	if v := f.verify[id]; v != nil && v.expiry.After(time.Now().Add(ttl-cooldown)) {
		return false, nil
	}
	f.verify[id] = &fakeVerify{hash: hash, expiry: time.Now().Add(ttl)}
	return true, nil
}

func (f *fakeAuthRepo) ClaimVerifyAttempt(_ context.Context, id uuid.UUID, max int) (string, error) {
	v := f.verify[id]
	if v == nil || time.Now().After(v.expiry) || v.attempts >= max {
		return "", apperror.NotFound("no valid verification code")
	}
	v.attempts++
	return v.hash, nil
}

func (f *fakeAuthRepo) CompleteEmailVerification(_ context.Context, id uuid.UUID, hash string) (bool, error) {
	v := f.verify[id]
	if v == nil || v.hash != hash {
		return false, nil
	}
	delete(f.verify, id)
	f.users[id].EmailVerified = true
	return true, nil
}

func (f *fakeAuthRepo) GetByID(_ context.Context, id uuid.UUID) (*domain.User, error) {
	if u, ok := f.users[id]; ok {
		return u, nil
	}
	return nil, apperror.NotFound("user not found")
}

func (f *fakeAuthRepo) GetByEmail(_ context.Context, email string) (*domain.User, error) {
	for _, u := range f.users {
		if strings.EqualFold(u.Email, email) {
			return u, nil
		}
	}
	return nil, apperror.NotFound("user not found")
}

func (f *fakeAuthRepo) SetResetCode(_ context.Context, id uuid.UUID, hash string, expiry time.Time) error {
	u := f.users[id]
	u.ResetToken, u.ResetExpiry, u.ResetAttempts = &hash, &expiry, 0
	return nil
}

func (f *fakeAuthRepo) ClaimResetAttempt(_ context.Context, id uuid.UUID, max int) (string, error) {
	u := f.users[id]
	if u.ResetToken == nil || time.Now().After(*u.ResetExpiry) || u.ResetAttempts >= max {
		return "", apperror.NotFound("no valid reset code")
	}
	u.ResetAttempts++
	return *u.ResetToken, nil
}

func (f *fakeAuthRepo) CompletePasswordReset(_ context.Context, id uuid.UUID, hash, password string) (bool, error) {
	u := f.users[id]
	if u.ResetToken == nil || *u.ResetToken != hash {
		return false, nil
	}
	u.Password, u.ResetToken, u.ResetExpiry = password, nil, nil
	u.TokenVersion++
	return true, nil
}

func (f *fakeAuthRepo) RevokeSessions(_ context.Context, id uuid.UUID) error {
	f.users[id].TokenVersion++
	return nil
}

// fakeMailer keeps the last code it was asked to send.
type fakeMailer struct{ to, code string }

func (m *fakeMailer) SendResetToken(to, code string) error {
	m.to, m.code = to, code
	return nil
}

func (m *fakeMailer) SendVerificationCode(to, code string) error {
	m.to, m.code = to, code
	return nil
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
	return &fakeAuthRepo{users: map[uuid.UUID]*domain.User{id: {ID: id, Email: "amina@example.com", Password: hash}}}, id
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
	access, refresh, _ := authutil.GenerateTokens(id, 0, testJWT)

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
	_, refresh, _ := authutil.GenerateTokens(id, 0, testJWT)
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

func TestLoginIgnoresEmailCase(t *testing.T) {
	repo, _ := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	if _, err := svc.Login(context.Background(), "  Amina@Example.COM ", "correct-pass"); err != nil {
		t.Fatalf("login with another case: %v", err)
	}
	if _, err := svc.Login(context.Background(), "nobody@example.com", "x"); status(err) != 401 {
		t.Fatalf("unknown email: want 401, got %v", err)
	}
}

func TestPasswordResetFlow(t *testing.T) {
	repo, id := newAuthFixture(t)
	mail := &fakeMailer{}
	svc := NewAuthService(repo, testJWT, mail)
	ctx := context.Background()
	_, oldRefresh, _ := authutil.GenerateTokens(id, 0, testJWT)

	if err := svc.RequestPasswordReset(ctx, "AMINA@example.com"); err != nil || mail.code == "" {
		t.Fatalf("request: %v (code %q)", err, mail.code)
	}
	if *repo.users[id].ResetToken == mail.code {
		t.Fatal("the code must not be stored in clear")
	}
	if err := svc.ResetPassword(ctx, "other@example.com", mail.code, "new-password"); status(err) != 400 {
		t.Fatalf("code with another email: want 400, got %v", err)
	}
	if err := svc.ResetPassword(ctx, "amina@example.com", mail.code, "new-password"); err != nil {
		t.Fatalf("reset: %v", err)
	}
	if _, err := svc.Login(ctx, "amina@example.com", "new-password"); err != nil {
		t.Fatalf("login with the new password: %v", err)
	}
	if err := svc.ResetPassword(ctx, "amina@example.com", mail.code, "again-password"); status(err) != 400 {
		t.Fatalf("a code works once: want 400, got %v", err)
	}
	if _, err := svc.Refresh(ctx, oldRefresh); status(err) != 401 {
		t.Fatalf("sessions from before the reset must be revoked, got %v", err)
	}
}

func TestPasswordResetAttemptsAreLimited(t *testing.T) {
	repo, id := newAuthFixture(t)
	mail := &fakeMailer{}
	svc := NewAuthService(repo, testJWT, mail)
	ctx := context.Background()
	if err := svc.RequestPasswordReset(ctx, "amina@example.com"); err != nil {
		t.Fatal(err)
	}
	wrong := 0
	for i := 0; wrong < maxResetAttempts; i++ {
		if guess := fmt.Sprintf("%06d", i); guess != mail.code {
			if err := svc.ResetPassword(ctx, "amina@example.com", guess, "hacked-pass"); status(err) != 400 {
				t.Fatalf("wrong code: want 400, got %v", err)
			}
			wrong++
		}
	}
	if err := svc.ResetPassword(ctx, "amina@example.com", mail.code, "new-password"); status(err) != 400 {
		t.Fatalf("after %d wrong guesses the right code must fail too, got %v", maxResetAttempts, err)
	}
	if repo.users[id].TokenVersion != 0 {
		t.Fatal("password changed despite exhausted attempts")
	}
}

func TestPasswordResetCooldownKeepsTheCode(t *testing.T) {
	repo, _ := newAuthFixture(t)
	mail := &fakeMailer{}
	svc := NewAuthService(repo, testJWT, mail)
	ctx := context.Background()
	_ = svc.RequestPasswordReset(ctx, "amina@example.com")
	first := mail.code
	mail.code = ""
	if err := svc.RequestPasswordReset(ctx, "amina@example.com"); err != nil || mail.code != "" {
		t.Fatalf("a second request within a minute must not send a new code (err %v, sent %q)", err, mail.code)
	}
	if err := svc.ResetPassword(ctx, "amina@example.com", first, "new-password"); err != nil {
		t.Fatalf("the first code still works: %v", err)
	}
}

func TestRevokeSessions(t *testing.T) {
	repo, id := newAuthFixture(t)
	svc := NewAuthService(repo, testJWT, nil)
	_, refresh, _ := authutil.GenerateTokens(id, 0, testJWT)
	if err := svc.RevokeSessions(context.Background(), id); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Refresh(context.Background(), refresh); status(err) != 401 {
		t.Fatalf("revoked session must not refresh, got %v", err)
	}
}

func TestEmailVerificationFlow(t *testing.T) {
	repo := &fakeAuthRepo{users: map[uuid.UUID]*domain.User{}}
	mail := &fakeMailer{}
	svc := NewAuthService(repo, testJWT, mail).(*authService)
	svc.background = func(f func()) { f() }
	ctx := context.Background()

	// Signing up sends the code.
	if _, err := svc.Register(ctx, "Yusuf@Example.com", "long-password", "Yusuf"); err != nil {
		t.Fatal(err)
	}
	var id uuid.UUID
	for k := range repo.users {
		id = k
	}
	if mail.to != "yusuf@example.com" || len(mail.code) != 6 {
		t.Fatalf("the sign-up code goes to the address: to %q code %q", mail.to, mail.code)
	}
	if repo.verify[id].hash == mail.code || repo.verify[id].hash == svc.resetCodeHash(id, mail.code) {
		t.Fatal("the code is stored as its own HMAC, never in clear nor as a reset code")
	}
	code := mail.code

	// Asking again within a minute keeps the pending code.
	mail.code = ""
	if err := svc.SendEmailVerification(ctx, id); err != nil || mail.code != "" {
		t.Fatalf("no second code within a minute (err %v, sent %q)", err, mail.code)
	}

	// A wrong code is refused.
	if err := svc.VerifyEmail(ctx, id, "000000"); status(err) != 400 && code != "000000" {
		t.Fatalf("wrong code: want 400, got %v", err)
	}
	if err := svc.VerifyEmail(ctx, id, " "+code+" "); err != nil {
		t.Fatalf("verify: %v", err)
	}
	if !repo.users[id].EmailVerified {
		t.Fatal("the email is verified")
	}
	if err := svc.VerifyEmail(ctx, id, code); status(err) != 400 {
		t.Fatalf("a code works once, got %v", err)
	}
	mail.code = ""
	if err := svc.SendEmailVerification(ctx, id); err != nil || mail.code != "" {
		t.Fatalf("a verified email gets no code (err %v, sent %q)", err, mail.code)
	}
}

func TestEmailVerificationAttemptsAreLimited(t *testing.T) {
	repo, id := newAuthFixture(t)
	mail := &fakeMailer{}
	svc := NewAuthService(repo, testJWT, mail)
	ctx := context.Background()
	if err := svc.SendEmailVerification(ctx, id); err != nil {
		t.Fatal(err)
	}
	wrong := 0
	for i := 0; wrong < maxVerifyAttempts; i++ {
		if guess := fmt.Sprintf("%06d", i); guess != mail.code {
			if err := svc.VerifyEmail(ctx, id, guess); status(err) != 400 {
				t.Fatalf("wrong code: want 400, got %v", err)
			}
			wrong++
		}
	}
	if err := svc.VerifyEmail(ctx, id, mail.code); status(err) != 400 {
		t.Fatalf("after %d wrong guesses the right code must fail too, got %v", maxVerifyAttempts, err)
	}
	if repo.users[id].EmailVerified {
		t.Fatal("verified despite exhausted attempts")
	}
}
