package impl

import (
	"strings"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

// Any member can start a shared khatm and take juz; whoever started it, or
// the circle's owner, can delete it.
type circleKhatmService struct {
	repo   domain.CircleKhatmRepository
	access domain.CircleAccess
}

func NewCircleKhatmService(repo domain.CircleKhatmRepository, access domain.CircleAccess) service.CircleKhatmService {
	return &circleKhatmService{repo: repo, access: access}
}

func (s *circleKhatmService) requireMember(circleID, userID string) (owner bool, err error) {
	member, owner, err := s.access.Membership(circleID, userID)
	if err != nil {
		return false, err
	}
	if !member {
		return false, apperror.Forbidden("you are not a member of this circle")
	}
	return owner, nil
}

// khatmOf loads a khatm and checks it belongs to the circle (ids in the URL
// could point at another circle's khatm).
func (s *circleKhatmService) khatmOf(circleID string, id int) (*domain.CircleKhatm, error) {
	k, err := s.repo.Get(id)
	if err != nil {
		return nil, err
	}
	if k.CircleID != circleID {
		return nil, apperror.NotFound("khatm not found")
	}
	return k, nil
}

func validJuz(juz int) error {
	if juz < 1 || juz > domain.TotalJuz {
		return apperror.Validation("juz must be between 1 and 30")
	}
	return nil
}

func (s *circleKhatmService) List(circleID, userID string) ([]domain.CircleKhatm, error) {
	if _, err := s.requireMember(circleID, userID); err != nil {
		return nil, err
	}
	return s.repo.List(circleID)
}

func (s *circleKhatmService) Create(circleID, userID, title string) (*domain.CircleKhatm, error) {
	if _, err := s.requireMember(circleID, userID); err != nil {
		return nil, err
	}
	title = strings.TrimSpace(title)
	if len([]rune(title)) > 80 {
		return nil, apperror.Validation("title is too long (80 characters max)")
	}
	n, err := s.repo.CountActive(circleID)
	if err != nil {
		return nil, err
	}
	if n >= domain.MaxActiveCircleKhatms {
		return nil, apperror.Conflict("this circle already has 3 khatms in progress: finish one first")
	}
	return s.repo.Create(circleID, userID, title)
}

func (s *circleKhatmService) Delete(circleID string, khatmID int, userID string) error {
	owner, err := s.requireMember(circleID, userID)
	if err != nil {
		return err
	}
	k, err := s.khatmOf(circleID, khatmID)
	if err != nil {
		return err
	}
	if !owner && (k.CreatedBy == nil || *k.CreatedBy != userID) {
		return apperror.Forbidden("only whoever started this khatm, or the circle owner, can delete it")
	}
	return s.repo.Delete(khatmID)
}

// open checks membership, the juz and that the khatm is still running.
func (s *circleKhatmService) open(circleID string, khatmID, juz int, userID string) error {
	if _, err := s.requireMember(circleID, userID); err != nil {
		return err
	}
	if err := validJuz(juz); err != nil {
		return err
	}
	k, err := s.khatmOf(circleID, khatmID)
	if err != nil {
		return err
	}
	if k.CompletedAt != nil {
		return apperror.Conflict("this khatm is complete")
	}
	return nil
}

func (s *circleKhatmService) Claim(circleID string, khatmID, juz int, userID string) (*domain.CircleKhatm, error) {
	if err := s.open(circleID, khatmID, juz, userID); err != nil {
		return nil, err
	}
	ok, err := s.repo.Claim(khatmID, juz, userID)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, apperror.Conflict("someone has already taken this juz")
	}
	return s.repo.Get(khatmID)
}

func (s *circleKhatmService) Release(circleID string, khatmID, juz int, userID string) (*domain.CircleKhatm, error) {
	if err := s.open(circleID, khatmID, juz, userID); err != nil {
		return nil, err
	}
	if err := s.repo.Release(khatmID, juz, userID); err != nil {
		return nil, err
	}
	return s.repo.Get(khatmID)
}

func (s *circleKhatmService) SetDone(circleID string, khatmID, juz int, userID string, done bool) (*domain.CircleKhatm, error) {
	if err := s.open(circleID, khatmID, juz, userID); err != nil {
		return nil, err
	}
	ok, err := s.repo.SetDone(khatmID, juz, userID, done)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, apperror.Forbidden("take this juz before marking it read")
	}
	if done {
		if _, err := s.repo.CompleteIfFull(khatmID); err != nil {
			return nil, err
		}
	}
	return s.repo.Get(khatmID)
}
