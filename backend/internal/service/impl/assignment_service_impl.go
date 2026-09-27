package impl

import (
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

// The circle owner is its teacher: only they assign lessons and see the
// class report. Members see the assignments and their own progress.
type assignmentService struct {
	repo   domain.AssignmentRepository
	access domain.CircleAccess
}

func NewAssignmentService(repo domain.AssignmentRepository, access domain.CircleAccess) service.AssignmentService {
	return &assignmentService{repo: repo, access: access}
}

func (s *assignmentService) requireTeacher(circleID, userID string) error {
	_, owner, err := s.access.Membership(circleID, userID)
	if err != nil {
		return err
	}
	if !owner {
		return apperror.Forbidden("only the circle owner can do this")
	}
	return nil
}

func (s *assignmentService) ClassProgress(circleID, userID string) ([]domain.StudentProgress, error) {
	if err := s.requireTeacher(circleID, userID); err != nil {
		return nil, err
	}
	now := time.Now()
	students, err := s.repo.ClassProgress(circleID, now)
	if err != nil {
		return nil, err
	}
	for i := range students {
		st := &students[i]
		streak := domain.StreakState{Current: st.StreakCurrent, LastGoalDay: st.LastGoalDay, Freezes: st.Freezes}
		st.Streak = domain.EffectiveStreak(streak, domain.LocalDay(now, st.Timezone))
	}
	return students, nil
}

func (s *assignmentService) List(circleID, userID string) ([]domain.CircleAssignment, bool, error) {
	member, owner, err := s.access.Membership(circleID, userID)
	if err != nil {
		return nil, false, err
	}
	if !member {
		return nil, false, apperror.Forbidden("you are not a member of this circle")
	}
	list, err := s.repo.List(circleID, userID)
	return list, owner, err
}

func (s *assignmentService) Assign(circleID, userID string, a *domain.CircleAssignment) error {
	if err := s.requireTeacher(circleID, userID); err != nil {
		return err
	}
	if a.LessonID <= 0 {
		return apperror.Validation("lesson_id is required")
	}
	a.Note = strings.TrimSpace(a.Note)
	if len(a.Note) > 500 {
		return apperror.Validation("note is too long (500 characters max)")
	}
	a.CircleID = circleID
	return s.repo.Create(a, userID)
}

func (s *assignmentService) Remove(circleID, userID string, id int) error {
	if err := s.requireTeacher(circleID, userID); err != nil {
		return err
	}
	return s.repo.Delete(circleID, id)
}

func (s *assignmentService) Report(circleID, userID string, id int) (*domain.AssignmentReport, error) {
	if err := s.requireTeacher(circleID, userID); err != nil {
		return nil, err
	}
	a, err := s.repo.Get(circleID, id)
	if err != nil {
		return nil, err
	}
	members, err := s.repo.Report(circleID, a.LessonID)
	if err != nil {
		return nil, err
	}
	return &domain.AssignmentReport{Assignment: *a, Members: members}, nil
}
