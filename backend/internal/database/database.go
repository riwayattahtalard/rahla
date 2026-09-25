package database

import (
	"os"
	"time"

	"github.com/jmoiron/sqlx"
	_ "github.com/lib/pq"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
)

var DB *sqlx.DB

func Connect() {
	connStr := os.Getenv("DB_URL")
	if connStr == "" {
		connStr = "postgres://quarn_user:quarn_pass@localhost:5432/quarn_db?sslmode=disable"
	}

	var err error
	for i := 0; i < 10; i++ {
		DB, err = sqlx.Open("postgres", connStr)
		if err == nil {
			// Connection pool tuning for a moderately loaded API server.
			// MaxOpenConns caps total connections; MaxIdleConns reduces reconnect overhead.
			DB.SetMaxOpenConns(25)
			DB.SetMaxIdleConns(5)
			DB.SetConnMaxLifetime(5 * time.Minute)
			DB.SetConnMaxIdleTime(1 * time.Minute)

			if err = DB.Ping(); err == nil {
				logger.Info().Msg("Connected to database successfully")
				return
			}
		}
		logger.Warn().Msgf("Database not ready, retrying in 2s... (%d/10)", i+1)
		time.Sleep(2 * time.Second)
	}

	logger.Fatal().Msg("Could not connect to database after 10 attempts")
}
