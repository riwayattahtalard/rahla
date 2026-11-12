package database

import (
	"fmt"
	"io/fs"
	"sort"
	"strings"

	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/jmoiron/sqlx"
)

// bootstrapFile is the first schema (users, azkar, surahs…), applied before
// the numbered migrations and recorded under bootstrapVersion.
const (
	bootstrapFile    = "init.sql"
	bootstrapVersion = "init"
)

// Migrate applies the bootstrap schema, then every numbered *.sql file from
// migrations that isn't recorded in schema_migrations yet, in name order, each
// in its own transaction. A failing migration stops startup: running against a
// half-migrated schema is worse.
func Migrate(db *sqlx.DB, migrations fs.FS) error {
	if _, err := db.Exec(`
		CREATE TABLE IF NOT EXISTS schema_migrations (
			version TEXT PRIMARY KEY,
			applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
		)`); err != nil {
		return fmt.Errorf("create schema_migrations: %w", err)
	}

	names, err := fs.Glob(migrations, "[0-9]*.sql")
	if err != nil {
		return err
	}
	sort.Strings(names)
	// The bootstrap schema first: the numbered migrations alter its tables.
	names = append([]string{bootstrapFile}, names...)

	applied := map[string]bool{}
	var done []string
	if err := db.Select(&done, `SELECT version FROM schema_migrations`); err != nil {
		return fmt.Errorf("read schema_migrations: %w", err)
	}
	for _, v := range done {
		applied[v] = true
	}

	for _, name := range names {
		version := strings.TrimSuffix(name, ".sql")
		if name == bootstrapFile {
			version = bootstrapVersion
		}
		if applied[version] {
			continue
		}
		body, err := fs.ReadFile(migrations, name)
		if err != nil {
			return err
		}
		tx, err := db.Beginx()
		if err != nil {
			return err
		}
		if _, err := tx.Exec(string(body)); err != nil {
			tx.Rollback()
			return fmt.Errorf("migration %s: %w", version, err)
		}
		if _, err := tx.Exec(`INSERT INTO schema_migrations (version) VALUES ($1)`, version); err != nil {
			tx.Rollback()
			return fmt.Errorf("record migration %s: %w", version, err)
		}
		if err := tx.Commit(); err != nil {
			return fmt.Errorf("commit migration %s: %w", version, err)
		}
		logger.Info().Str("version", version).Msg("migration applied")
	}
	return nil
}
