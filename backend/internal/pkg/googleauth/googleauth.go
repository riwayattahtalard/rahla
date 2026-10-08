// Package googleauth checks the ID tokens of "Sign in with Google" sent by the
// app: signature against Google's published keys, issuer, audience (our OAuth
// client IDs) and expiry.
package googleauth

import (
	"context"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// GoogleCertsURL lists the keys Google signs ID tokens with (JWK format).
const GoogleCertsURL = "https://www.googleapis.com/oauth2/v3/certs"

var issuers = map[string]bool{"accounts.google.com": true, "https://accounts.google.com": true}

// Identity is what a valid token says about the user.
type Identity struct {
	Subject       string // Google's stable user id
	Email         string
	EmailVerified bool
	Name          string
}

type Verifier struct {
	audiences map[string]bool
	certsURL  string
	client    *http.Client
	now       func() time.Time

	mu      sync.Mutex
	keys    map[string]*rsa.PublicKey
	expires time.Time
}

// New returns a verifier accepting tokens issued for these client IDs, or nil
// when there is none (Google sign-in is then off).
func New(clientIDs []string, certsURL string) *Verifier {
	aud := map[string]bool{}
	for _, id := range clientIDs {
		if id = strings.TrimSpace(id); id != "" {
			aud[id] = true
		}
	}
	if len(aud) == 0 {
		return nil
	}
	return &Verifier{audiences: aud, certsURL: certsURL, client: &http.Client{Timeout: 10 * time.Second}, now: time.Now}
}

var ErrInvalidToken = errors.New("invalid Google ID token")

func (v *Verifier) Verify(ctx context.Context, token string) (*Identity, error) {
	claims := jwt.MapClaims{}
	_, err := jwt.ParseWithClaims(token, claims, func(t *jwt.Token) (interface{}, error) {
		kid, _ := t.Header["kid"].(string)
		return v.key(ctx, kid)
	}, jwt.WithValidMethods([]string{"RS256"}), jwt.WithExpirationRequired(), jwt.WithTimeFunc(v.now), jwt.WithLeeway(time.Minute))
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrInvalidToken, err)
	}
	if iss, _ := claims.GetIssuer(); !issuers[iss] {
		return nil, fmt.Errorf("%w: issuer %q", ErrInvalidToken, iss)
	}
	aud, _ := claims.GetAudience()
	ok := false
	for _, a := range aud {
		ok = ok || v.audiences[a]
	}
	if !ok {
		return nil, fmt.Errorf("%w: audience %v", ErrInvalidToken, aud)
	}
	sub, _ := claims.GetSubject()
	if sub == "" {
		return nil, fmt.Errorf("%w: no subject", ErrInvalidToken)
	}
	id := &Identity{Subject: sub}
	id.Email, _ = claims["email"].(string)
	id.Name, _ = claims["name"].(string)
	switch ev := claims["email_verified"].(type) { // a boolean, or "true" in older tokens
	case bool:
		id.EmailVerified = ev
	case string:
		id.EmailVerified = ev == "true"
	}
	return id, nil
}

// key returns the public key `kid`, fetching Google's keys when they are
// unknown or stale (Google rotates them every few days).
func (v *Verifier) key(ctx context.Context, kid string) (*rsa.PublicKey, error) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if k, ok := v.keys[kid]; ok && v.now().Before(v.expires) {
		return k, nil
	}
	keys, maxAge, err := v.fetch(ctx)
	if err != nil {
		if k, ok := v.keys[kid]; ok { // Google unreachable: the known key still verifies
			return k, nil
		}
		return nil, err
	}
	v.keys, v.expires = keys, v.now().Add(maxAge)
	if k, ok := keys[kid]; ok {
		return k, nil
	}
	return nil, fmt.Errorf("unknown key %q", kid)
}

var maxAgeRe = regexp.MustCompile(`max-age=(\d+)`)

func (v *Verifier) fetch(ctx context.Context) (map[string]*rsa.PublicKey, time.Duration, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.certsURL, nil)
	if err != nil {
		return nil, 0, err
	}
	resp, err := v.client.Do(req)
	if err != nil {
		return nil, 0, fmt.Errorf("google certs: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, 0, fmt.Errorf("google certs: status %d", resp.StatusCode)
	}
	var set struct {
		Keys []struct {
			Kid string `json:"kid"`
			Kty string `json:"kty"`
			N   string `json:"n"`
			E   string `json:"e"`
		} `json:"keys"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&set); err != nil {
		return nil, 0, fmt.Errorf("google certs: %w", err)
	}
	keys := map[string]*rsa.PublicKey{}
	for _, k := range set.Keys {
		if k.Kty != "RSA" {
			continue
		}
		n, err1 := base64.RawURLEncoding.DecodeString(k.N)
		e, err2 := base64.RawURLEncoding.DecodeString(k.E)
		if err1 != nil || err2 != nil {
			continue
		}
		keys[k.Kid] = &rsa.PublicKey{N: new(big.Int).SetBytes(n), E: int(new(big.Int).SetBytes(e).Int64())}
	}
	maxAge := time.Hour
	if m := maxAgeRe.FindStringSubmatch(resp.Header.Get("Cache-Control")); m != nil {
		if s, err := strconv.Atoi(m[1]); err == nil && s > 0 {
			maxAge = time.Duration(s) * time.Second
		}
	}
	return keys, maxAge, nil
}
