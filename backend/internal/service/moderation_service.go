package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

// ModerationService: reports, deletion and blocking for what members write in
// circles, and the admin review of reports.
type ModerationService interface {
	ReportReflection(userID, circleID, reflectionID, reason string) error
	// DeleteReflection: by its author or the circle's owner.
	DeleteReflection(userID, circleID, reflectionID string) error
	Block(userID, targetID string) error
	Unblock(userID, targetID string) error
	ListBlocked(userID string) ([]domain.BlockedUser, error)

	// Admin
	OpenReports() ([]domain.ReportedReflection, error)
	// ResolveReports closes the reports: "dismiss" keeps the reflection,
	// "delete" removes it.
	ResolveReports(reflectionID, action string) error
}
