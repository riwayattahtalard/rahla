// Package migrations embeds the SQL schema into the binary: init.sql (the
// bootstrap schema, applied first as version "init") and the versioned
// migrations, applied in name order (0000_..., 0001_...) by database.Migrate,
// each exactly once, tracked in the schema_migrations table.
//
// The older one-off seeds and fixes (now in backend/scripts/legacy-sql/) were
// applied by hand in the past; they are not all safe to re-run and are not
// part of this sequence.
package migrations

import "embed"

//go:embed *.sql
var FS embed.FS
