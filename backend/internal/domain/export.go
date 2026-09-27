package domain

import "encoding/json"

// UserExport is everything the app stores about one user, for the right of
// access / portability (GDPR art. 15 and 20). Secrets (password hash, reset
// token) are never included.
type UserExport struct {
	FormatVersion int                        `json:"format_version"`
	ExportedAt    string                     `json:"exported_at"`
	Data          map[string]json.RawMessage `json:"data"` // table → rows
}

type ExportRepository interface {
	UserData(userID string) (map[string]json.RawMessage, error)
}
