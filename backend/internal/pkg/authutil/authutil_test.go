package authutil

import (
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

func TestTokenRoundTrip(t *testing.T) {
	id := uuid.New()
	cfg := JWTConfig{Secret: "s", AccessExpiry: time.Hour, RefreshExpiry: time.Hour}
	access, refresh, err := GenerateTokens(id, 0, uuid.Nil, cfg)
	if err != nil {
		t.Fatal(err)
	}
	for _, tok := range []string{access, refresh} {
		claims, err := VerifyToken(tok, "s")
		if err != nil || claims.UserID != id {
			t.Fatalf("VerifyToken = %v, %v; want user %s", claims, err, id)
		}
	}
}

func TestVerifyTokenRejects(t *testing.T) {
	id := uuid.New()
	expired, _, _ := GenerateTokens(id, 0, uuid.Nil, JWTConfig{Secret: "s", AccessExpiry: -time.Minute, RefreshExpiry: time.Hour})
	valid, _, _ := GenerateTokens(id, 0, uuid.Nil, JWTConfig{Secret: "s", AccessExpiry: time.Hour, RefreshExpiry: time.Hour})
	none, _ := jwt.NewWithClaims(jwt.SigningMethodNone, &Claims{UserID: id}).SignedString(jwt.UnsafeAllowNoneSignatureType)

	for name, tc := range map[string]struct{ tok, secret string }{
		"expired":      {expired, "s"},
		"wrong secret": {valid, "other"},
		"alg none":     {none, "s"},
		"garbage":      {"not.a.jwt", "s"},
	} {
		if _, err := VerifyToken(tc.tok, tc.secret); err == nil {
			t.Errorf("%s: expected error", name)
		}
	}
}

func TestPasswordHash(t *testing.T) {
	h, err := HashPassword("correct horse")
	if err != nil {
		t.Fatal(err)
	}
	if !CheckPasswordHash("correct horse", h) || CheckPasswordHash("wrong", h) {
		t.Fatal("password hash check mismatch")
	}
}

func TestTokenTypes(t *testing.T) {
	access, refresh, _ := GenerateTokens(uuid.New(), 0, uuid.Nil, JWTConfig{Secret: "s", AccessExpiry: time.Hour, RefreshExpiry: time.Hour})
	a, _ := VerifyToken(access, "s")
	r, _ := VerifyToken(refresh, "s")
	if a.IsRefresh() || !r.IsRefresh() {
		t.Fatalf("access.IsRefresh=%v refresh.IsRefresh=%v", a.IsRefresh(), r.IsRefresh())
	}
}

func TestTokenCarriesVersion(t *testing.T) {
	access, refresh, _ := GenerateTokens(uuid.New(), 3, uuid.Nil, JWTConfig{Secret: "s", AccessExpiry: time.Hour, RefreshExpiry: time.Hour})
	for _, tok := range []string{access, refresh} {
		if c, err := VerifyToken(tok, "s"); err != nil || c.Version != 3 {
			t.Fatalf("version = %v (%v), want 3", c, err)
		}
	}
}
