package database

import (
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/jmoiron/sqlx"
	_ "github.com/lib/pq"
)

// Open connects to PostgreSQL, retrying while the database starts up
// (docker compose starts both at the same time). The caller owns the pool.
func Open(url string) (*sqlx.DB, error) {
	var lastErr error
	for attempt := 1; attempt <= 10; attempt++ {
		db, err := sqlx.Open("postgres", url)
		if err == nil {
			// Pool sized for a moderately loaded API server.
			db.SetMaxOpenConns(25)
			db.SetMaxIdleConns(5)
			db.SetConnMaxLifetime(5 * time.Minute)
			db.SetConnMaxIdleTime(1 * time.Minute)
			if err = db.Ping(); err == nil {
				logger.Info().Msg("connected to database")
				return db, nil
			}
			db.Close()
		}
		lastErr = err
		logger.Warn().Err(err).Msgf("database not ready, retrying in 2s (%d/10)", attempt)
		time.Sleep(2 * time.Second)
	}
	return nil, fmt.Errorf("could not connect to database: %w", lastErr)
}
