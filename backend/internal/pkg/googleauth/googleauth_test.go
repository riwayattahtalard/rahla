package googleauth

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"math/big"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const clientID = "123-web.apps.googleusercontent.com"

// fakeGoogle serves a JWK set like Google's, and counts the fetches.
func fakeGoogle(t *testing.T, key *rsa.PrivateKey, kid string) (*httptest.Server, *int) {
	t.Helper()
	fetches := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fetches++
		w.Header().Set("Cache-Control", "public, max-age=3600")
		_ = json.NewEncoder(w).Encode(map[string]any{"keys": []map[string]string{{
			"kid": kid, "kty": "RSA", "alg": "RS256",
			"n": base64.RawURLEncoding.EncodeToString(key.N.Bytes()),
			"e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(key.E)).Bytes()),
		}}})
	}))
	t.Cleanup(srv.Close)
	return srv, &fetches
}

func sign(t *testing.T, key *rsa.PrivateKey, kid string, claims jwt.MapClaims) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	tok.Header["kid"] = kid
	s, err := tok.SignedString(key)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func validClaims() jwt.MapClaims {
	return jwt.MapClaims{
		"iss": "https://accounts.google.com", "aud": clientID, "sub": "1098",
		"email": "amina@gmail.com", "email_verified": true, "name": "Amina",
		"exp": time.Now().Add(time.Hour).Unix(), "iat": time.Now().Unix(),
	}
}

func TestVerify(t *testing.T) {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	srv, fetches := fakeGoogle(t, key, "k1")
	v := New([]string{" ", clientID}, srv.URL)
	ctx := context.Background()

	id, err := v.Verify(ctx, sign(t, key, "k1", validClaims()))
	if err != nil {
		t.Fatal(err)
	}
	if id.Subject != "1098" || id.Email != "amina@gmail.com" || !id.EmailVerified || id.Name != "Amina" {
		t.Fatalf("identity = %+v", id)
	}
	if _, err := v.Verify(ctx, sign(t, key, "k1", validClaims())); err != nil || *fetches != 1 {
		t.Fatalf("keys are cached (fetches %d, err %v)", *fetches, err)
	}

	bad := map[string]func(jwt.MapClaims){
		"another app's token": func(c jwt.MapClaims) { c["aud"] = "someone-else.apps.googleusercontent.com" },
		"another issuer":      func(c jwt.MapClaims) { c["iss"] = "https://evil.example" },
		"expired":             func(c jwt.MapClaims) { c["exp"] = time.Now().Add(-2 * time.Hour).Unix() },
		"no expiry":           func(c jwt.MapClaims) { delete(c, "exp") },
		"no subject":          func(c jwt.MapClaims) { delete(c, "sub") },
	}
	for name, change := range bad {
		c := validClaims()
		change(c)
		if _, err := v.Verify(ctx, sign(t, key, "k1", c)); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}

	// Signed with a key that isn't Google's.
	other, _ := rsa.GenerateKey(rand.Reader, 2048)
	if _, err := v.Verify(ctx, sign(t, other, "k1", validClaims())); err == nil {
		t.Error("a token signed by another key was accepted")
	}
	// Not RS256 (e.g. HMAC with the public key as secret).
	hs := jwt.NewWithClaims(jwt.SigningMethodHS256, validClaims())
	hs.Header["kid"] = "k1"
	forged, _ := hs.SignedString([]byte("secret"))
	if _, err := v.Verify(ctx, forged); err == nil {
		t.Error("an HS256 token was accepted")
	}
}

func TestUnknownKeyRefetches(t *testing.T) {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	srv, fetches := fakeGoogle(t, key, "new")
	v := New([]string{clientID}, srv.URL)
	v.keys = map[string]*rsa.PublicKey{"old": &key.PublicKey}
	v.expires = time.Now().Add(time.Hour)
	if _, err := v.Verify(context.Background(), sign(t, key, "new", validClaims())); err != nil || *fetches != 1 {
		t.Fatalf("a rotated key is fetched (fetches %d, err %v)", *fetches, err)
	}
}

func TestOffWithoutClientIDs(t *testing.T) {
	if New(nil, GoogleCertsURL) != nil || New([]string{"", " "}, GoogleCertsURL) != nil {
		t.Fatal("no client ID: no verifier")
	}
}
