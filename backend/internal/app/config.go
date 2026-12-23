// Package app is the composition root: it reads configuration, builds the
// object graph (repositories → services → HTTP handlers) and the Fiber app.
// It is the only package that knows every concrete type.
package app

import (
	"errors"
	"os"
	"strings"
)

type Config struct {
	Port           string
	DatabaseURL    string
	JWTSecret      string
	AllowedOrigins string
	// Header carrying the real client IP behind a trusted proxy (e.g. ngrok on the Pi).
	ProxyHeader string
	// Optional self-hosted Quran speech recognition service (asr/).
	ASRURL         string
	SkipMigrations bool
	// The web build of the app (mobile/ `npm run build:web`), served on the
	// API's origin. Empty: no web app.
	WebDir string

	MailtrapToken       string
	MailtrapSenderEmail string
	MailtrapSenderName  string

	// OAuth client IDs whose Google ID tokens are accepted (comma-separated:
	// the web client ID the app signs in with, plus the iOS one later).
	// Empty: Google sign-in is off.
	GoogleClientIDs []string

	// SHA-256 fingerprints of the Android signing keys (comma-separated):
	// links to this server then open in the installed app. Empty: they open
	// the web version.
	AndroidCertFingerprints []string
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// LoadConfig reads the environment and rejects unsafe configurations.
func LoadConfig() (Config, error) {
	cfg := Config{
		Port:                env("PORT", "8080"),
		DatabaseURL:         env("DB_URL", "postgres://quarn_user:quarn_pass@localhost:5432/quarn_db?sslmode=disable"),
		JWTSecret:           os.Getenv("JWT_SECRET"),
		AllowedOrigins:      env("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:8081"),
		ProxyHeader:         os.Getenv("PROXY_HEADER"),
		ASRURL:              os.Getenv("ASR_URL"),
		SkipMigrations:      os.Getenv("SKIP_MIGRATIONS") == "true",
		WebDir:              os.Getenv("WEB_DIR"),
		MailtrapToken:       os.Getenv("MAILTRAP_TOKEN"),
		MailtrapSenderEmail: os.Getenv("MAILTRAP_SENDER_EMAIL"),
		MailtrapSenderName:  os.Getenv("MAILTRAP_SENDER_NAME"),
		GoogleClientIDs:     strings.Split(os.Getenv("GOOGLE_CLIENT_IDS"), ","),

		AndroidCertFingerprints: strings.Split(os.Getenv("ANDROID_CERT_SHA256"), ","),
	}
	if cfg.JWTSecret == "" {
		return cfg, errors.New("JWT_SECRET is not set")
	}
	if len(cfg.JWTSecret) < 16 {
		return cfg, errors.New("JWT_SECRET is too short (16 characters minimum)")
	}
	return cfg, nil
}
