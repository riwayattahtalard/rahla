package impl

import (
	"fmt"
	"math/rand"
	"strconv"
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

const maxAyahsPerSession = 300

// Side effects of practising, shared with the rest of the app. Any of them may
// be nil (tests); failures are logged but never fail the session itself.
type (
	// activityRecorder is AnalyticsService.RecordEvent: the single entry point
	// for user activity, so practising also counts for badges, goals, circle
	// goals and the Ummah Pulse.
	activityRecorder interface {
		RecordEvent(userID, eventType, entityType, entityID string, metadata map[string]interface{}) error
	}
	streakUpdater interface {
		UpdateProgress(userID string, date time.Time) (*domain.UserStreak, error)
	}
	gardenTender interface {
		TendGarden(userID, activityType string) (*domain.GardenState, error)
	}
)

type learnService struct {
	repo     domain.LearnRepository
	activity activityRecorder
	streak   streakUpdater
	garden   gardenTender
	now      func() time.Time
}

func NewLearnService(repo domain.LearnRepository, activity activityRecorder, streak streakUpdater, garden gardenTender) service.LearnService {
	return &learnService{repo: repo, activity: activity, streak: streak, garden: garden, now: time.Now}
}

func (s *learnService) ListCourses(userID string) ([]domain.LearnCourse, error) {
	return s.repo.ListCourses(userID, true)
}

func (s *learnService) ListLessons(userID string, courseID int) ([]domain.LearnLesson, error) {
	return s.repo.ListLessons(userID, courseID)
}

func (s *learnService) GetLesson(userID string, lessonID int) (*domain.LearnLesson, error) {
	return s.repo.GetLesson(userID, lessonID)
}

func (s *learnService) ReviewQueue(userID string, limit int) (*domain.ReviewQueue, error) {
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	return s.repo.DueReviews(userID, s.now(), limit)
}

func (s *learnService) Path(userID string) (*domain.Path, error) {
	courses, err := s.repo.ListCourses(userID, true)
	if err != nil {
		return nil, err
	}
	lessons := make(map[int][]domain.LearnLesson, len(courses))
	for _, c := range courses {
		if lessons[c.ID], err = s.repo.ListLessons(userID, c.ID); err != nil {
			return nil, err
		}
	}
	reviews, err := s.repo.AllReviews(userID)
	if err != nil {
		return nil, err
	}
	challenges, err := s.repo.SectionChallenges(userID)
	if err != nil {
		return nil, err
	}
	now := s.now()
	path := domain.BuildPath(courses, lessons, reviews, challenges, now, rand.New(rand.NewSource(now.UnixNano())))
	return &path, nil
}

func (s *learnService) Mistakes(userID string, limit int) ([]domain.MistakeAyah, error) {
	if limit <= 0 || limit > 50 {
		limit = 10
	}
	return s.repo.Mistakes(userID, limit)
}

// SubmitSession stores the attempts of one practice session, updates lesson
// progress and, for memory/review sessions, the ayahs' spaced-repetition state.
// Listening and reading are practice steps: they count towards progress but
// don't schedule reviews, since reciting with the text visible proves little
// about memorisation.
func (s *learnService) SubmitSession(userID string, sess domain.LearnSession) (*domain.LearnSessionResult, error) {
	if !domain.ValidLearnMode(sess.Mode) {
		return nil, apperror.Validation("mode must be one of listen, read, memory, review")
	}
	if len(sess.Ayahs) == 0 || len(sess.Ayahs) > maxAyahsPerSession {
		return nil, apperror.Validation(fmt.Sprintf("a session needs between 1 and %d ayahs", maxAyahsPerSession))
	}
	switch sess.Mode {
	case domain.LearnModeReview:
	case domain.LearnModeChallenge:
		if sess.CourseID == nil {
			return nil, apperror.Validation("course_id is required for a challenge")
		}
	default:
		if sess.LessonID == nil {
			return nil, apperror.Validation("lesson_id is required outside review sessions")
		}
	}

	// A challenge may only use ayahs of its section's lessons.
	var sectionAyahs map[[2]int]bool
	if sess.Mode == domain.LearnModeChallenge {
		lessons, err := s.repo.ListLessons(userID, *sess.CourseID)
		if err != nil {
			return nil, err
		}
		if len(lessons) == 0 {
			return nil, apperror.NotFound("section not found")
		}
		sectionAyahs = map[[2]int]bool{}
		for _, l := range lessons {
			for a := l.AyahStart; a <= l.AyahEnd; a++ {
				sectionAyahs[[2]int{l.SurahNumber, a}] = true
			}
		}
	}

	var lesson *domain.LearnLesson
	if sess.LessonID != nil {
		l, err := s.repo.GetLesson(userID, *sess.LessonID)
		if err != nil {
			return nil, err
		}
		lesson = l
	}

	total := 0.0
	for i := range sess.Ayahs {
		a := &sess.Ayahs[i]
		if a.Score < 0 || a.Score > 1 {
			return nil, apperror.Validation("score must be between 0 and 1")
		}
		if lesson != nil && (a.SurahNumber != lesson.SurahNumber || a.AyahNumber < lesson.AyahStart || a.AyahNumber > lesson.AyahEnd) {
			return nil, apperror.Validation(fmt.Sprintf("ayah %d:%d is not part of this lesson", a.SurahNumber, a.AyahNumber))
		}
		if a.SurahNumber < 1 || a.SurahNumber > domain.TotalSurahs || a.AyahNumber < 1 {
			return nil, apperror.Validation("invalid ayah reference")
		}
		if sectionAyahs != nil && !sectionAyahs[[2]int{a.SurahNumber, a.AyahNumber}] {
			return nil, apperror.Validation(fmt.Sprintf("ayah %d:%d is not part of this section", a.SurahNumber, a.AyahNumber))
		}
		if len(a.Transcript) > 4000 {
			a.Transcript = a.Transcript[:4000]
		}
		total += a.Score
	}
	score := total / float64(len(sess.Ayahs))

	if err := s.repo.SaveAttempts(userID, sess.LessonID, sess.Mode, sess.Ayahs); err != nil {
		return nil, err
	}

	res := &domain.LearnSessionResult{Score: score, NextReviews: []domain.AyahReview{}}
	if lesson != nil {
		res.Passed = score >= lesson.PassScore
		// A lesson is mastered only when recited from memory at the pass score.
		completed := res.Passed && sess.Mode == domain.LearnModeMemory
		if err := s.repo.UpsertLessonProgress(userID, lesson.ID, sess.Mode, score, res.Passed, completed); err != nil {
			return nil, err
		}
		res.LessonDone = completed || lesson.CompletedAt != nil
		if updated, err := s.repo.GetLesson(userID, lesson.ID); err == nil {
			res.Lesson = updated
		}
	} else if sess.Mode == domain.LearnModeChallenge {
		res.Passed = score >= domain.ChallengePassScore
		if err := s.repo.SaveChallenge(userID, *sess.CourseID, score, res.Passed); err != nil {
			return nil, err
		}
	} else {
		res.Passed = score >= 0.8
	}

	if sess.Mode == domain.LearnModeMemory || sess.Mode == domain.LearnModeReview || sess.Mode == domain.LearnModeChallenge {
		next, err := s.scheduleReviews(userID, sess.Ayahs)
		if err != nil {
			return nil, err
		}
		res.NextReviews = next
	}

	s.recordPractice(userID, sess, score, res.Passed)
	return res, nil
}

// recordPractice makes a recitation session count like any other Quran
// engagement: journey/heatmap activity, the daily streak and the garden's water.
func (s *learnService) recordPractice(userID string, sess domain.LearnSession, score float64, passed bool) {
	surahs := map[int]bool{}
	perfect := 0
	for _, a := range sess.Ayahs {
		surahs[a.SurahNumber] = true
		if a.Score >= 1 {
			perfect++
		}
	}
	if s.activity != nil {
		// The session itself: XP, daily goal, streak and quests (see domain.XPForEvent).
		entityID := "review"
		if sess.LessonID != nil {
			entityID = strconv.Itoa(*sess.LessonID)
		} else if sess.CourseID != nil {
			entityID = "course-" + strconv.Itoa(*sess.CourseID)
		}
		meta := map[string]interface{}{"mode": sess.Mode, "passed": passed, "ayahs": len(sess.Ayahs), "perfect": perfect, "score": score,
			domain.MetaOccurredAt: sess.OccurredAt}
		if err := s.activity.RecordEvent(userID, domain.EventLearnSession, "lesson", entityID, meta); err != nil {
			logger.Warn().Err(err).Msg("learn: session event failed")
		}
		for surah := range surahs {
			meta := map[string]interface{}{"source": "learn", "mode": sess.Mode, "score": score, domain.MetaOccurredAt: sess.OccurredAt}
			if err := s.activity.RecordEvent(userID, "view_content", "surah", strconv.Itoa(surah), meta); err != nil {
				logger.Warn().Err(err).Msg("learn: activity log failed")
			}
		}
	}
	if s.streak != nil {
		if _, err := s.streak.UpdateProgress(userID, s.now()); err != nil {
			logger.Warn().Err(err).Msg("learn: streak update failed")
		}
	}
	if s.garden != nil {
		if _, err := s.garden.TendGarden(userID, "view_content"); err != nil {
			logger.Warn().Err(err).Msg("learn: garden update failed")
		}
	}
}

func (s *learnService) scheduleReviews(userID string, ayahs []domain.AyahAttempt) ([]domain.AyahReview, error) {
	keys := make([][2]int, 0, len(ayahs))
	for _, a := range ayahs {
		keys = append(keys, [2]int{a.SurahNumber, a.AyahNumber})
	}
	existing, err := s.repo.GetReviews(userID, keys)
	if err != nil {
		return nil, err
	}

	now := s.now()
	// If an ayah was recited twice in one session, the last result wins.
	updated := map[[2]int]domain.AyahReview{}
	order := [][2]int{}
	for _, a := range ayahs {
		k := [2]int{a.SurahNumber, a.AyahNumber}
		cur, ok := updated[k]
		if !ok {
			if cur, ok = existing[k]; !ok {
				cur = domain.NewAyahReview(a.SurahNumber, a.AyahNumber, now)
			}
			order = append(order, k)
		}
		updated[k] = domain.ScheduleReview(cur, a.Score, now)
	}

	out := make([]domain.AyahReview, 0, len(order))
	for _, k := range order {
		out = append(out, updated[k])
	}
	if err := s.repo.SaveReviews(userID, out); err != nil {
		return nil, err
	}
	return out, nil
}

// ── Admin ────────────────────────────────────────────────────────────────────

var validLevels = map[string]bool{"beginner": true, "intermediate": true, "advanced": true}

func validateCourse(c *domain.LearnCourse) error {
	c.Title = strings.TrimSpace(c.Title)
	if c.Title == "" {
		return apperror.Validation("title is required")
	}
	if c.Level == "" {
		c.Level = "beginner"
	}
	if !validLevels[c.Level] {
		return apperror.Validation("level must be beginner, intermediate or advanced")
	}
	return nil
}

func (s *learnService) validateLesson(l *domain.LearnLesson) error {
	l.Title = strings.TrimSpace(l.Title)
	if l.Title == "" {
		return apperror.Validation("title is required")
	}
	if l.CourseID <= 0 {
		return apperror.Validation("course_id is required")
	}
	if l.PassScore == 0 {
		l.PassScore = 0.8
	}
	if l.PassScore < 0.3 || l.PassScore > 1 {
		return apperror.Validation("pass_score must be between 0.3 and 1")
	}
	if l.AyahStart < 1 || l.AyahEnd < l.AyahStart {
		return apperror.Validation("ayah range is invalid")
	}
	count, err := s.repo.SurahAyahCount(l.SurahNumber)
	if err != nil {
		return err
	}
	if count > 0 && l.AyahEnd > count {
		return apperror.Validation(fmt.Sprintf("surah %d only has %d ayahs", l.SurahNumber, count))
	}
	return nil
}

func (s *learnService) Stats() (*domain.LearnStats, error) {
	return s.repo.Stats(s.now())
}

func (s *learnService) AdminListCourses() ([]domain.LearnCourse, error) {
	return s.repo.ListCourses("", false)
}

func (s *learnService) AdminListLessons(courseID int) ([]domain.LearnLesson, error) {
	return s.repo.ListLessons("", courseID)
}

func (s *learnService) CreateCourse(c *domain.LearnCourse) error {
	if err := validateCourse(c); err != nil {
		return err
	}
	return s.repo.CreateCourse(c)
}

func (s *learnService) UpdateCourse(c *domain.LearnCourse) error {
	if err := validateCourse(c); err != nil {
		return err
	}
	return s.repo.UpdateCourse(c)
}

func (s *learnService) DeleteCourse(id int) error { return s.repo.DeleteCourse(id) }

func (s *learnService) CreateLesson(l *domain.LearnLesson) error {
	if err := s.validateLesson(l); err != nil {
		return err
	}
	return s.repo.CreateLesson(l)
}

func (s *learnService) UpdateLesson(l *domain.LearnLesson) error {
	if err := s.validateLesson(l); err != nil {
		return err
	}
	return s.repo.UpdateLesson(l)
}

func (s *learnService) DeleteLesson(id int) error { return s.repo.DeleteLesson(id) }
