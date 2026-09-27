package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

// ExportService builds a user's personal data export (GDPR access/portability).
type ExportService interface {
	Export(userID string) (*domain.UserExport, error)
}
