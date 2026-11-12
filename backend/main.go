package main

import (
	"os"
	"os/signal"
	"syscall"
	"time"
	// Time zone data inside the binary: the Alpine image has no
	// /usr/share/zoneinfo, so every LoadLocation failed and users' streaks
	// and daily goals were counted in UTC.
	_ "time/tzdata"

	"github.com/SafraouOussema/quarn-backend/internal/app"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/database"
	"github.com/SafraouOussema/quarn-backend/migrations"
	"github.com/joho/godotenv"
)

func main() {
	_ = godotenv.Load() // .env is optional (compose passes env vars directly)
	logger.InitLogger()

	cfg, err := app.LoadConfig()
	if err != nil {
		logger.Fatal().Err(err).Msg("invalid configuration — refusing to start")
	}
	if cfg.MailtrapToken == "" {
		logger.Warn().Msg("MAILTRAP_TOKEN not set — emails will not be sent")
	}

	db, err := database.Open(cfg.DatabaseURL)
	if err != nil {
		logger.Fatal().Err(err).Msg("database unavailable")
	}
	defer db.Close()

	// Bring the schema up to date before serving.
	if !cfg.SkipMigrations {
		if err := database.Migrate(db, migrations.FS); err != nil {
			logger.Fatal().Err(err).Msg("database migration failed — refusing to start")
		}
	}

	server := app.NewServer(cfg, app.NewContainer(db, cfg))

	go func() {
		logger.Info().Msgf("server starting on port %s", cfg.Port)
		if err := server.Listen(":" + cfg.Port); err != nil {
			logger.Fatal().Err(err).Msg("server stopped")
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	// In-flight requests get a few seconds to finish; systemd then restarts
	// us. Without a deadline, one stuck download could block the restart.
	logger.Info().Msg("shutting down…")
	if err := server.ShutdownWithTimeout(10 * time.Second); err != nil {
		logger.Error().Err(err).Msg("shutdown")
	}
}
