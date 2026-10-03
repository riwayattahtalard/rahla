package impl

import (
	"strings"
	"unicode/utf8"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type moderationService struct {
	repo   domain.ModerationRepository
	access domain.CircleAccess
}

func NewModerationService(repo domain.ModerationRepository, access domain.CircleAccess) service.ModerationService {
	return &moderationService{repo: repo, access: access}
}

// reflectionIn checks that the user belongs to the circle and that the
// reflection is one of its own; it returns the reflection's author.
func (s *moderationService) reflectionIn(userID, circleID, reflectionID string) (author string, owner bool, err error) {
	member, owner, err := s.access.Membership(circleID, userID)
	if err != nil {
		return "", false, err
	}
	if !member {
		return "", false, apperror.Forbidden("you are not a member of this circle")
	}
	circle, author, err := s.repo.ReflectionOwner(reflectionID)
	if err != nil {
		return "", false, err
	}
	if circle != circleID {
		return "", false, apperror.NotFound("reflection not found")
	}
	return author, owner, nil
}

func (s *moderationService) ReportReflection(userID, circleID, reflectionID, reason string) error {
	author, _, err := s.reflectionIn(userID, circleID, reflectionID)
	if err != nil {
		return err
	}
	if author == userID {
		return apperror.BadRequest("you can't report your own reflection")
	}
	reason = strings.TrimSpace(reason)
	if utf8.RuneCountInString(reason) > domain.MaxReportReason {
		reason = string([]rune(reason)[:domain.MaxReportReason])
	}
	return s.repo.ReportReflection(reflectionID, userID, reason)
}

func (s *moderationService) DeleteReflection(userID, circleID, reflectionID string) error {
	author, owner, err := s.reflectionIn(userID, circleID, reflectionID)
	if err != nil {
		return err
	}
	if author != userID && !owner {
		return apperror.Forbidden("only its author or the circle's owner can delete a reflection")
	}
	return s.repo.DeleteReflection(reflectionID)
}

func (s *moderationService) Block(userID, targetID string) error {
	if targetID == "" || targetID == userID {
		return apperror.BadRequest("choose another user to block")
	}
	return s.repo.Block(userID, targetID)
}

func (s *moderationService) Unblock(userID, targetID string) error {
	return s.repo.Unblock(userID, targetID)
}

func (s *moderationService) ListBlocked(userID string) ([]domain.BlockedUser, error) {
	return s.repo.ListBlocked(userID)
}

func (s *moderationService) OpenReports() ([]domain.ReportedReflection, error) {
	return s.repo.OpenReports(200)
}

func (s *moderationService) ResolveReports(reflectionID, action string) error {
	switch action {
	case "dismiss":
		return s.repo.ResolveReports(reflectionID)
	case "delete":
		// The reports go with the reflection (ON DELETE CASCADE).
		return s.repo.DeleteReflection(reflectionID)
	}
	return apperror.Validation(`action must be "dismiss" or "delete"`)
}
