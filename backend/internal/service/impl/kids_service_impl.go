package impl

import (
	"strings"
	"time"
	"unicode/utf8"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type kidsService struct {
	repo       domain.KidsRepository
	curriculum []domain.QaidaUnit
	lessons    map[string]domain.QaidaLesson // by key
	byOrder    []domain.QaidaLesson          // index = order-1
	lessonUnit map[string]domain.QaidaUnit
	now        func() time.Time
}

func NewKidsService(repo domain.KidsRepository) service.KidsService {
	s := &kidsService{
		repo:       repo,
		curriculum: domain.QaidaCurriculum(),
		lessons:    map[string]domain.QaidaLesson{},
		lessonUnit: map[string]domain.QaidaUnit{},
		now:        time.Now,
	}
	for _, u := range s.curriculum {
		for _, l := range u.Lessons {
			s.lessons[l.Key] = l
			s.lessonUnit[l.Key] = u
			s.byOrder = append(s.byOrder, l)
		}
	}
	return s
}

func (s *kidsService) Curriculum() []domain.QaidaUnit { return s.curriculum }

// kidOf returns the child if it belongs to this parent; anything else is a 404
// so a parent cannot even learn that another family's child id exists.
func (s *kidsService) kidOf(parentID string, kidID int) (*domain.KidProfile, error) {
	kid, err := s.repo.GetKid(kidID)
	if err != nil {
		return nil, err
	}
	if kid == nil || kid.ParentID != parentID {
		return nil, apperror.NotFound("child not found")
	}
	return kid, nil
}

func validateKid(name, avatar string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > domain.MaxKidNameLength {
		return "", apperror.Validation("a name must be 1 to 40 characters")
	}
	if !domain.KidAvatars[avatar] {
		return "", apperror.Validation("unknown avatar")
	}
	return name, nil
}

func (s *kidsService) ListKids(parentID string) ([]domain.KidSummary, error) {
	kids, err := s.repo.ListKids(parentID)
	if err != nil {
		return nil, err
	}
	summaries := make([]domain.KidSummary, 0, len(kids))
	for _, k := range kids {
		progress, err := s.repo.Progress(k.ID)
		if err != nil {
			return nil, err
		}
		summaries = append(summaries, s.summarize(k, progress))
	}
	return summaries, nil
}

func (s *kidsService) summarize(k domain.KidProfile, progress []domain.KidLessonProgress) domain.KidSummary {
	sum := domain.KidSummary{KidProfile: k, Lessons: len(s.byOrder), Stickers: []string{}}
	done := map[string]bool{}
	weekAgo := s.now().AddDate(0, 0, -7)
	for _, p := range progress {
		if _, known := s.lessons[p.LessonKey]; !known {
			continue // a lesson removed from the course no longer counts
		}
		done[p.LessonKey] = true
		sum.Stars += p.Stars
		sum.LessonsDone++
		if p.UpdatedAt.After(weekAgo) {
			sum.WeekLessons++
			sum.WeekStars += p.Stars
		}
	}
	for _, u := range s.curriculum {
		if unitDone(u, done) {
			sum.Stickers = append(sum.Stickers, u.Sticker)
		}
	}
	return sum
}

func unitDone(u domain.QaidaUnit, done map[string]bool) bool {
	for _, l := range u.Lessons {
		if !done[l.Key] {
			return false
		}
	}
	return true
}

func (s *kidsService) CreateKid(parentID, name, avatar string) (*domain.KidProfile, error) {
	name, err := validateKid(name, avatar)
	if err != nil {
		return nil, err
	}
	n, err := s.repo.CountKids(parentID)
	if err != nil {
		return nil, err
	}
	if n >= domain.MaxKidsPerParent {
		return nil, apperror.Validation("a family can have up to 6 children")
	}
	kid := &domain.KidProfile{ParentID: parentID, Name: name, Avatar: avatar}
	if err := s.repo.CreateKid(kid); err != nil {
		return nil, err
	}
	return kid, nil
}

func (s *kidsService) UpdateKid(parentID string, kidID int, name, avatar string) (*domain.KidProfile, error) {
	kid, err := s.kidOf(parentID, kidID)
	if err != nil {
		return nil, err
	}
	if kid.Name, err = validateKid(name, avatar); err != nil {
		return nil, err
	}
	kid.Avatar = avatar
	if err := s.repo.UpdateKid(kid); err != nil {
		return nil, err
	}
	return kid, nil
}

func (s *kidsService) DeleteKid(parentID string, kidID int) error {
	if _, err := s.kidOf(parentID, kidID); err != nil {
		return err
	}
	return s.repo.DeleteKid(kidID)
}

func (s *kidsService) Progress(parentID string, kidID int) ([]domain.KidLessonProgress, error) {
	if _, err := s.kidOf(parentID, kidID); err != nil {
		return nil, err
	}
	return s.repo.Progress(kidID)
}

// CompleteLesson records a finished lesson. Lessons unlock in order: a lesson
// can be played once the previous one of the course is done.
func (s *kidsService) CompleteLesson(parentID string, kidID int, lessonKey string, mistakes int) (*domain.LessonResult, error) {
	if _, err := s.kidOf(parentID, kidID); err != nil {
		return nil, err
	}
	lesson, ok := s.lessons[lessonKey]
	if !ok {
		return nil, apperror.NotFound("lesson not found")
	}
	if mistakes < 0 || mistakes > 1000 {
		return nil, apperror.Validation("invalid mistakes count")
	}
	progress, err := s.repo.Progress(kidID)
	if err != nil {
		return nil, err
	}
	done := map[string]bool{}
	for _, p := range progress {
		done[p.LessonKey] = true
	}
	if lesson.Order > 1 && !done[s.byOrder[lesson.Order-2].Key] {
		return nil, apperror.Forbidden("this lesson is still locked")
	}

	unit := s.lessonUnit[lessonKey]
	unitWasDone := unitDone(unit, done)

	saved, err := s.repo.SaveProgress(kidID, lessonKey, domain.StarsFor(mistakes))
	if err != nil {
		return nil, err
	}
	done[lessonKey] = true
	res := &domain.LessonResult{Progress: *saved}
	if !unitWasDone && unitDone(unit, done) {
		res.EarnedSticker = unit.Sticker
	}
	return res, nil
}
