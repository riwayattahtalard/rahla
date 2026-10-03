package domain

import "time"

// ReportsToHide is how many open reports hide a reflection from everyone but
// its author until an admin reviews it.
const ReportsToHide = 3

// MaxReportReason bounds the free-text reason of a report.
const MaxReportReason = 500

// ReportedReflection is one reflection awaiting review, with its open reports.
type ReportedReflection struct {
	ReflectionID string    `json:"reflection_id" db:"reflection_id"`
	Content      string    `json:"content" db:"content"`
	CircleID     string    `json:"circle_id" db:"circle_id"`
	CircleName   string    `json:"circle_name" db:"circle_name"`
	AuthorID     string    `json:"author_id" db:"author_id"`
	AuthorName   string    `json:"author_name" db:"author_name"`
	AuthorEmail  string    `json:"author_email" db:"author_email"`
	Reports      int       `json:"reports" db:"reports"`
	Reasons      []string  `json:"reasons" db:"-"`
	FirstAt      time.Time `json:"first_reported_at" db:"first_at"`
	PostedAt     time.Time `json:"posted_at" db:"posted_at"`
}

// BlockedUser is someone the user blocked.
type BlockedUser struct {
	UserID    string    `json:"user_id" db:"user_id"`
	FullName  string    `json:"full_name" db:"full_name"`
	BlockedAt time.Time `json:"blocked_at" db:"blocked_at"`
}

type ModerationRepository interface {
	// ReflectionOwner returns the circle and author of a reflection (NotFound if none).
	ReflectionOwner(reflectionID string) (circleID, authorID string, err error)
	ReportReflection(reflectionID, reporterID, reason string) error
	DeleteReflection(reflectionID string) error
	Block(blockerID, blockedID string) error
	Unblock(blockerID, blockedID string) error
	ListBlocked(blockerID string) ([]BlockedUser, error)
	OpenReports(limit int) ([]ReportedReflection, error)
	ResolveReports(reflectionID string) error
}
