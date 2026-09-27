package impl

import (
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

// fakeLearnRepo keeps everything in memory; only what the service uses is implemented.
type fakeLearnRepo struct {
	domain.LearnRepository
	lessons  map[int]*domain.LearnLesson
	reviews  map[[2]int]domain.AyahReview
	attempts int
	progress map[int]struct {
		mode      string
		completed bool
	}
	ayahCount  map[int]int
	challenges map[int]domain.SectionChallenge
	passedMode map[string]bool
}

func newFakeRepo() *fakeLearnRepo {
	return &fakeLearnRepo{
		lessons: map[int]*domain.LearnLesson{
			1: {ID: 1, SurahNumber: 112, AyahStart: 1, AyahEnd: 4, PassScore: 0.8},
		},
		reviews: map[[2]int]domain.AyahReview{},
		progress: map[int]struct {
			mode      string
			completed bool
		}{},
		ayahCount:  map[int]int{112: 4},
		challenges: map[int]domain.SectionChallenge{},
		passedMode: map[string]bool{},
	}
}

func (f *fakeLearnRepo) GetLesson(_ string, id int) (*domain.LearnLesson, error) {
	l, ok := f.lessons[id]
	if !ok {
		return nil, apperror.NotFound("lesson not found")
	}
	cp := *l
	return &cp, nil
}
func (f *fakeLearnRepo) SaveAttempts(_ string, _ *int, _ string, a []domain.AyahAttempt) error {
	f.attempts += len(a)
	return nil
}
func (f *fakeLearnRepo) ListLessons(_ string, courseID int) ([]domain.LearnLesson, error) {
	out := []domain.LearnLesson{}
	for _, l := range f.lessons {
		if l.CourseID == courseID {
			out = append(out, *l)
		}
	}
	return out, nil
}
func (f *fakeLearnRepo) SaveChallenge(_ string, courseID int, score float64, passed bool) error {
	f.challenges[courseID] = domain.SectionChallenge{CourseID: courseID, BestScore: score, Passed: passed}
	return nil
}
func (f *fakeLearnRepo) UpsertLessonProgress(_ string, id int, mode string, _ float64, passed, completed bool) error {
	f.passedMode[mode] = passed
	f.progress[id] = struct {
		mode      string
		completed bool
	}{mode, completed}
	if completed {
		now := time.Now()
		f.lessons[id].CompletedAt = &now
	}
	return nil
}
func (f *fakeLearnRepo) GetReviews(_ string, keys [][2]int) (map[[2]int]domain.AyahReview, error) {
	out := map[[2]int]domain.AyahReview{}
	for _, k := range keys {
		if r, ok := f.reviews[k]; ok {
			out[k] = r
		}
	}
	return out, nil
}
func (f *fakeLearnRepo) SaveReviews(_ string, rs []domain.AyahReview) error {
	for _, r := range rs {
		f.reviews[[2]int{r.SurahNumber, r.AyahNumber}] = r
	}
	return nil
}
func (f *fakeLearnRepo) SurahAyahCount(s int) (int, error) {
	n, ok := f.ayahCount[s]
	if !ok {
		return 0, apperror.Validation("surah does not exist")
	}
	return n, nil
}
func (f *fakeLearnRepo) CreateLesson(l *domain.LearnLesson) error { l.ID = 99; return nil }

func intp(i int) *int { return &i }

func ayahs(scores ...float64) []domain.AyahAttempt {
	out := []domain.AyahAttempt{}
	for i, s := range scores {
		out = append(out, domain.AyahAttempt{SurahNumber: 112, AyahNumber: i + 1, Score: s})
	}
	return out
}

func isValidation(err error) bool {
	ae, ok := apperror.As(err)
	return ok && ae.Status == 400
}

func TestSubmitSessionValidation(t *testing.T) {
	svc := NewLearnService(newFakeRepo(), nil, nil, nil)
	cases := map[string]domain.LearnSession{
		"bad mode":          {LessonID: intp(1), Mode: "sing", Ayahs: ayahs(1)},
		"no ayahs":          {LessonID: intp(1), Mode: "read"},
		"lesson missing":    {Mode: "read", Ayahs: ayahs(1)},
		"score > 1":         {LessonID: intp(1), Mode: "read", Ayahs: ayahs(1.5)},
		"ayah out of range": {LessonID: intp(1), Mode: "read", Ayahs: []domain.AyahAttempt{{SurahNumber: 112, AyahNumber: 9, Score: 1}}},
		"wrong surah":       {LessonID: intp(1), Mode: "read", Ayahs: []domain.AyahAttempt{{SurahNumber: 113, AyahNumber: 1, Score: 1}}},
	}
	for name, sess := range cases {
		if _, err := svc.SubmitSession("u", sess); !isValidation(err) {
			t.Errorf("%s: expected validation error, got %v", name, err)
		}
	}
}

func TestReadingDoesNotCompleteOrSchedule(t *testing.T) {
	repo := newFakeRepo()
	svc := NewLearnService(repo, nil, nil, nil)
	res, err := svc.SubmitSession("u", domain.LearnSession{LessonID: intp(1), Mode: "read", Ayahs: ayahs(1, 1, 1, 1)})
	if err != nil {
		t.Fatal(err)
	}
	if !res.Passed || res.LessonDone {
		t.Fatalf("read at 100%%: passed=%v done=%v, want passed but not mastered", res.Passed, res.LessonDone)
	}
	if len(repo.reviews) != 0 || len(res.NextReviews) != 0 {
		t.Fatalf("reading must not schedule reviews")
	}
	if repo.attempts != 4 {
		t.Fatalf("attempts stored = %d, want 4", repo.attempts)
	}
}

func TestMemoryPassCompletesAndSchedules(t *testing.T) {
	repo := newFakeRepo()
	svc := NewLearnService(repo, nil, nil, nil)
	res, err := svc.SubmitSession("u", domain.LearnSession{LessonID: intp(1), Mode: "memory", Ayahs: ayahs(1, 0.9, 0.8, 0.7)})
	if err != nil {
		t.Fatal(err)
	}
	if res.Score < 0.84 || res.Score > 0.86 {
		t.Fatalf("score = %.3f, want 0.85", res.Score)
	}
	if !res.Passed || !res.LessonDone || !repo.progress[1].completed {
		t.Fatalf("memory at 85%% should master the lesson: %+v", res)
	}
	if len(repo.reviews) != 4 || len(res.NextReviews) != 4 {
		t.Fatalf("expected 4 scheduled ayahs, got %d", len(repo.reviews))
	}
}

func TestMemoryFailDoesNotComplete(t *testing.T) {
	repo := newFakeRepo()
	svc := NewLearnService(repo, nil, nil, nil)
	res, err := svc.SubmitSession("u", domain.LearnSession{LessonID: intp(1), Mode: "memory", Ayahs: ayahs(0.5, 0.5, 0.5, 0.5)})
	if err != nil {
		t.Fatal(err)
	}
	if res.Passed || res.LessonDone {
		t.Fatalf("50%% must not pass: %+v", res)
	}
	if r := repo.reviews[[2]int{112, 1}]; r.Lapses != 1 {
		t.Fatalf("failed ayah should be a lapse, got %+v", r)
	}
}

func TestReviewSessionWithoutLessonLastResultWins(t *testing.T) {
	repo := newFakeRepo()
	svc := NewLearnService(repo, nil, nil, nil)
	sess := domain.LearnSession{Mode: "review", Ayahs: []domain.AyahAttempt{
		{SurahNumber: 2, AyahNumber: 255, Score: 0.3},
		{SurahNumber: 2, AyahNumber: 255, Score: 1},
	}}
	res, err := svc.SubmitSession("u", sess)
	if err != nil {
		t.Fatal(err)
	}
	if len(res.NextReviews) != 1 {
		t.Fatalf("same ayah twice should yield one review, got %d", len(res.NextReviews))
	}
	r := repo.reviews[[2]int{2, 255}]
	if r.Lapses != 1 || r.Repetitions != 1 {
		t.Fatalf("fail then pass: lapses=%d reps=%d, want 1/1", r.Lapses, r.Repetitions)
	}
}

func TestLessonRangeValidatedAgainstSurah(t *testing.T) {
	svc := NewLearnService(newFakeRepo(), nil, nil, nil)
	err := svc.CreateLesson(&domain.LearnLesson{Title: "x", CourseID: 1, SurahNumber: 112, AyahStart: 1, AyahEnd: 9})
	if !isValidation(err) {
		t.Fatalf("112 has 4 ayahs, expected validation error, got %v", err)
	}
	l := &domain.LearnLesson{Title: " Al-Ikhlas ", CourseID: 1, SurahNumber: 112, AyahStart: 1, AyahEnd: 4}
	if err := svc.CreateLesson(l); err != nil {
		t.Fatal(err)
	}
	if l.PassScore != 0.8 || l.Title != "Al-Ikhlas" {
		t.Fatalf("defaults not applied: %+v", l)
	}
}

type spyDeps struct {
	activities []*domain.UserActivity
	metas      []map[string]interface{}
	streaks    int
	garden     []string
}

func (s *spyDeps) RecordEvent(userID, eventType, entityType, entityID string, meta map[string]interface{}) error {
	s.metas = append(s.metas, meta)
	s.activities = append(s.activities, &domain.UserActivity{UserID: userID, EventType: eventType, EntityType: entityType, EntityID: entityID})
	return nil
}
func (s *spyDeps) UpdateProgress(string, time.Time) (*domain.UserStreak, error) {
	s.streaks++
	return &domain.UserStreak{}, nil
}
func (s *spyDeps) TendGarden(_ string, kind string) (*domain.GardenState, error) {
	s.garden = append(s.garden, kind)
	return &domain.GardenState{}, nil
}

func TestSessionFeedsStreakJourneyAndGarden(t *testing.T) {
	spy := &spyDeps{}
	svc := NewLearnService(newFakeRepo(), spy, spy, spy)
	if _, err := svc.SubmitSession("u", domain.LearnSession{LessonID: intp(1), Mode: "read", Ayahs: ayahs(1, 1)}); err != nil {
		t.Fatal(err)
	}
	if len(spy.activities) != 2 || spy.activities[0].EventType != domain.EventLearnSession || spy.activities[0].EntityID != "1" {
		t.Fatalf("expected the learn_session event first, got %+v", spy.activities)
	}
	if m := spy.metas[0]; m["mode"] != "read" || m["passed"] != true || m["ayahs"] != 2 || m["perfect"] != 2 {
		t.Fatalf("session metadata: %+v", m)
	}
	if spy.activities[1].EventType != "view_content" || spy.activities[1].EntityID != "112" {
		t.Fatalf("expected a view_content activity for surah 112, got %+v", spy.activities[1])
	}
	if spy.streaks != 1 || len(spy.garden) != 1 || spy.garden[0] != "view_content" {
		t.Fatalf("streak=%d garden=%v, want 1 and [view_content]", spy.streaks, spy.garden)
	}
}

func TestFailedModeIsNotMarkedDone(t *testing.T) {
	repo := newFakeRepo()
	svc := NewLearnService(repo, nil, nil, nil)
	if _, err := svc.SubmitSession("u", domain.LearnSession{LessonID: intp(1), Mode: "read", Ayahs: ayahs(0.2, 0.2)}); err != nil {
		t.Fatal(err)
	}
	if repo.passedMode["read"] {
		t.Fatal("a failed read must not tick the read step")
	}
}

func TestSectionChallenge(t *testing.T) {
	repo := newFakeRepo()
	repo.lessons[1].CourseID = 7
	svc := NewLearnService(repo, nil, nil, nil)

	if _, err := svc.SubmitSession("u", domain.LearnSession{Mode: "challenge", Ayahs: ayahs(1)}); !isValidation(err) {
		t.Fatalf("challenge without course_id must be rejected, got %v", err)
	}
	outside := domain.LearnSession{Mode: "challenge", CourseID: intp(7), Ayahs: []domain.AyahAttempt{{SurahNumber: 2, AyahNumber: 255, Score: 1}}}
	if _, err := svc.SubmitSession("u", outside); !isValidation(err) {
		t.Fatalf("ayah outside the section must be rejected, got %v", err)
	}

	res, err := svc.SubmitSession("u", domain.LearnSession{Mode: "challenge", CourseID: intp(7), Ayahs: ayahs(0.9, 0.8, 1, 1)})
	if err != nil || !res.Passed || !repo.challenges[7].Passed {
		t.Fatalf("0.925 must pass the challenge: %+v %v", res, err)
	}
	if len(repo.reviews) != 4 {
		t.Fatal("a challenge schedules its ayahs like a memory session")
	}
	res, _ = svc.SubmitSession("u", domain.LearnSession{Mode: "challenge", CourseID: intp(7), Ayahs: ayahs(0.8, 0.8)})
	if res.Passed {
		t.Fatal("0.8 is below the challenge bar")
	}
}
