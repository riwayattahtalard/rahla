package database

import (
	"database/sql"
	"log"
	"os"
	"time"

	_ "github.com/lib/pq"
)

var DB *sql.DB

func Connect() {
	var err error
	connStr := os.Getenv("DB_URL")
	if connStr == "" {
		connStr = "postgres://quarn_user:quarn_pass@localhost:5432/quarn_db?sslmode=disable"
	}

	// Retry connection (Postgres takes time to start inside Docker)
	for i := 0; i < 10; i++ {
		DB, err = sql.Open("postgres", connStr)
		if err == nil {
			err = DB.Ping()
			if err == nil {
				log.Println("Connected to database successfully")
				return
			}
		}
		log.Printf("Database not ready, retrying in 2s... (%d/10)", i+1)
		time.Sleep(2 * time.Second)
	}

	log.Fatal("Could not connect to database after 10 attempts")
}
