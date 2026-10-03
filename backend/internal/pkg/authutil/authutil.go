package authutil

import (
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
	jwt.RegisteredClaims
}

// IsRefresh reports whether the token may only be used to obtain new tokens.
func (c *Claims) IsRefresh() bool { return c.Type == TokenTypeRefresh }

// GenerateTokens creates both access and refresh tokens.
func GenerateTokens(userID uuid.UUID, version int, config JWTConfig) (string, string, error) {
	// Access Token
	accessClaims := &Claims{
		UserID:  userID,
		Type:    TokenTypeAccess,
		Version: version,
		RegisteredClaims: jwt.RegisteredClaims{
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
		UserID:  userID,
		Type:    TokenTypeRefresh,
		Version: version,
		RegisteredClaims: jwt.RegisteredClaims{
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
