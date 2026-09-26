package domain

import (
	"crypto/sha256"
	"encoding/hex"
	"regexp"
	"strings"
	"time"
)

type CrashReport struct {
	ID            int        `json:"id" db:"id"`
	Message       string     `json:"message" db:"message"`
	Stack         string     `json:"stack" db:"stack"`
	Platform      string     `json:"platform" db:"platform"`
	AppVersion    string     `json:"app_version" db:"app_version"`
	IsFatal       bool       `json:"is_fatal" db:"is_fatal"`
	Context       string     `json:"context" db:"context"`
	Occurrences   int        `json:"occurrences" db:"occurrences"`
	AffectedUsers int        `json:"affected_users" db:"affected_users"`
	FirstSeen     time.Time  `json:"first_seen" db:"first_seen"`
	LastSeen      time.Time  `json:"last_seen" db:"last_seen"`
	ResolvedAt    *time.Time `json:"resolved_at" db:"resolved_at"`
}

var (
	numbers  = regexp.MustCompile(`\d+`)
	bundleID = regexp.MustCompile(`https?://[^\s)]+`)
)

// CrashFingerprint groups reports of the same bug: the message with numbers
// and URLs removed, plus the first two stack frames without line/column.
func CrashFingerprint(message, stack, platform string) string {
	norm := func(s string) string { return numbers.ReplaceAllString(bundleID.ReplaceAllString(s, ""), "#") }
	frames := []string{}
	for _, l := range strings.Split(stack, "\n") {
		l = strings.TrimSpace(l)
		if l == "" || l == message {
			continue
		}
		frames = append(frames, norm(l))
		if len(frames) == 2 {
			break
		}
	}
	sum := sha256.Sum256([]byte(platform + "|" + norm(message) + "|" + strings.Join(frames, "|")))
	return hex.EncodeToString(sum[:16])
}

type CrashRepository interface {
	Record(r *CrashReport, fingerprint string, userID string) error
	List(includeResolved bool, limit int) ([]CrashReport, error)
	Resolve(id int) error
}
