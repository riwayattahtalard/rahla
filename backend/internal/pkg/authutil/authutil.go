package authutil

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

type JWTConfig struct {
	Secret        string
	AccessExpiry  time.Duration
	RefreshExpiry time.Duration
}

// Token types. Access tokens authorise API calls; refresh tokens can only be
// exchanged for a new pair at /auth/refresh. Tokens issued before types existed
// carry no type and are treated as access tokens.
const (
	TokenTypeAccess  = "access"
	TokenTypeRefresh = "refresh"
)

type Claims struct {
	UserID uuid.UUID `json:"user_id"`
	Type   string    `json:"typ,omitempty"`
	// Version is the user's token_version when the token was issued. Raising
	// it in the database revokes every session (password reset, "sign out
	// everywhere"). Tokens issued before versions existed carry 0.
	Version int `json:"ver,omitempty"`
	// SessionID is the signed-in device (auth_sessions) the token belongs
	// to. Tokens issued before sessions existed carry none.
	SessionID string `json:"sid,omitempty"`
	jwt.RegisteredClaims
}

// IsRefresh reports whether the token may only be used to obtain new tokens.
func (c *Claims) IsRefresh() bool { return c.Type == TokenTypeRefresh }

// GenerateTokens creates both access and refresh tokens for a session. Each
// token gets a random id (jti): two renewals in the same second never produce
// the same refresh token.
func GenerateTokens(userID uuid.UUID, version int, sessionID uuid.UUID, config JWTConfig) (string, string, error) {
	sid := ""
	if sessionID != uuid.Nil {
		sid = sessionID.String()
	}
	// Access Token
	accessClaims := &Claims{
		UserID:    userID,
		Type:      TokenTypeAccess,
		Version:   version,
		SessionID: sid,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        uuid.NewString(),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(config.AccessExpiry)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	accessToken := jwt.NewWithClaims(jwt.SigningMethodHS256, accessClaims)
	signedAccess, err := accessToken.SignedString([]byte(config.Secret))
	if err != nil {
		return "", "", err
	}

	// Refresh Token
	refreshClaims := &Claims{
		UserID:    userID,
		Type:      TokenTypeRefresh,
		Version:   version,
		SessionID: sid,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        uuid.NewString(),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(config.RefreshExpiry)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	refreshToken := jwt.NewWithClaims(jwt.SigningMethodHS256, refreshClaims)
	signedRefresh, err := refreshToken.SignedString([]byte(config.Secret))
	if err != nil {
		return "", "", err
	}

	return signedAccess, signedRefresh, nil
}

// HashToken is what the database keeps of a refresh token (auth_sessions):
// its SHA-256, enough to recognise it, useless to sign in with.
func HashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// Session parses the token's session id: uuid.Nil when it has none.
func (c *Claims) Session() uuid.UUID {
	id, err := uuid.Parse(c.SessionID)
	if err != nil {
		return uuid.Nil
	}
	return id
}

// HashPassword creates a bcrypt hash.
func HashPassword(password string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	return string(bytes), err
}

// CheckPasswordHash compares a password with a hash.
func CheckPasswordHash(password, hash string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
	return err == nil
}

// VerifyToken parses and validates a JWT token.
func VerifyToken(tokenString, secret string) (*Claims, error) {
	token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(secret), nil
	})

	if err != nil {
		return nil, err
	}

	if claims, ok := token.Claims.(*Claims); ok && token.Valid {
		return claims, nil
	}

	return nil, fmt.Errorf("invalid token")
}
