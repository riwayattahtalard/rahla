// Package migrations embeds the versioned SQL migrations into the binary.
// Files are applied in name order (0001_..., 0002_...) by database.Migrate,
// each exactly once, tracked in the schema_migrations table.
//
// The older top-level *.sql scripts in backend/ are one-off seeds and fixes
// applied by hand in the past; they are not all safe to re-run and are not
// part of this sequence.
package migrations

import "embed"

//go:embed *.sql
var FS embed.FS
