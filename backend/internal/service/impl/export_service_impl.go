package impl

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type exportService struct {
	repo domain.ExportRepository
	now  func() time.Time
}

func NewExportService(repo domain.ExportRepository) service.ExportService {
	return &exportService{repo: repo, now: time.Now}
}

func (s *exportService) Export(userID string) (*domain.UserExport, error) {
	data, err := s.repo.UserData(userID)
	if err != nil {
		return nil, err
	}
	return &domain.UserExport{FormatVersion: 1, ExportedAt: s.now().UTC().Format(time.RFC3339), Data: data}, nil
}
