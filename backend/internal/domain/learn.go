package domain

import (
	"math"
	"time"
)

// Recitation modes a student can practise a lesson in.
const (
	LearnModeListen = "listen" // listen to the reciter, then repeat
	LearnModeRead   = "read"   // recite while the text is shown
	LearnModeMemory = "memory" // recite from memory, text hidden
	LearnModeReview = "review" // spaced-repetition review session
	// LearnModeChallenge is the end-of-section challenge: random ayahs from the
	// whole course, recited from memory. Passing it opens the next section.
	LearnModeChallenge = "challenge"
)

// ChallengePassScore is the word accuracy needed to pass a section challenge.
const ChallengePassScore = 0.85

// ValidLearnMode reports whether m is one of the recitation modes above.
func ValidLearnMode(m string) bool {
	switch m {
	case LearnModeListen, LearnModeRead, LearnModeMemory, LearnModeReview, LearnModeChallenge:
		return true
	}
	return false
}

type LearnCourse struct {
	ID               int    `json:"id" db:"id"`
	Title            string `json:"title" db:"title"`
	TitleAr          string `json:"title_ar" db:"title_ar"`
	Description      string `json:"description" db:"description"`
	Level            string `json:"level" db:"level"`
	OrderIndex       int    `json:"order_index" db:"order_index"`
	IsPublished      bool   `json:"is_published" db:"is_published"`
	LessonCount      int    `json:"lesson_count" db:"lesson_count"`
	CompletedLessons int    `json:"completed_lessons" db:"completed_lessons"`
}

type LearnLesson struct {
	ID          int     `json:"id" db:"id"`
	CourseID    int     `json:"course_id" db:"course_id"`
	Title       string  `json:"title" db:"title"`
	SurahNumber int     `json:"surah_number" db:"surah_number"`
	SurahNameAr string  `json:"surah_name_ar" db:"surah_name_ar"`
	SurahNameEn string  `json:"surah_name_en" db:"surah_name_en"`
	AyahStart   int     `json:"ayah_start" db:"ayah_start"`
	AyahEnd     int     `json:"ayah_end" db:"ayah_end"`
	OrderIndex  int     `json:"order_index" db:"order_index"`
	PassScore   float64 `json:"pass_score" db:"pass_score"`

	// Per-user progress (zero values when never attempted).
	BestScore   float64    `json:"best_score" db:"best_score"`
	Attempts    int        `json:"attempts" db:"attempts"`
	ModesDone   []string   `json:"modes_done" db:"-"`
	CompletedAt *time.Time `json:"completed_at" db:"completed_at"`
}

// WordResult is the client-side verdict for one expected word.
type WordResult struct {
	Word   string `json:"word"`
	Status string `json:"status"` // correct | wrong | missing
	Heard  string `json:"heard,omitempty"`
}

// AyahAttempt is one recited ayah inside a practice session.
type AyahAttempt struct {
	SurahNumber int          `json:"surah_number"`
	AyahNumber  int          `json:"ayah_number"`
	Score       float64      `json:"score"` // word accuracy 0..1
	WordResults []WordResult `json:"word_results"`
	Transcript  string       `json:"transcript"`
}

// LearnSession is what the app submits after practising a lesson (or a review).
type LearnSession struct {
	LessonID *int          `json:"lesson_id"` // nil for a pure review session
	CourseID *int          `json:"course_id"` // the section, for a challenge
	Mode     string        `json:"mode"`
	Ayahs    []AyahAttempt `json:"ayahs"`
	// When it was practised (X-Occurred-At, set by the handler): the outbox
	// may send it days later.
	OccurredAt time.Time `json:"-"`
}

type LearnSessionResult struct {
	Score       float64      `json:"score"`
	Passed      bool         `json:"passed"`
	LessonDone  bool         `json:"lesson_completed"`
	NextReviews []AyahReview `json:"next_reviews"`
	Lesson      *LearnLesson `json:"lesson,omitempty"`
}

// AyahReview is the spaced-repetition state of one ayah for one user.
type AyahReview struct {
	SurahNumber  int       `json:"surah_number" db:"surah_number"`
	AyahNumber   int       `json:"ayah_number" db:"ayah_number"`
	Ease         float64   `json:"ease" db:"ease"`
	IntervalDays int       `json:"interval_days" db:"interval_days"`
	Repetitions  int       `json:"repetitions" db:"repetitions"`
	Lapses       int       `json:"lapses" db:"lapses"`
	LastScore    *float64  `json:"last_score" db:"last_score"`
	DueAt        time.Time `json:"due_at" db:"due_at"`
	SurahNameAr  string    `json:"surah_name_ar,omitempty" db:"surah_name_ar"`
	SurahNameEn  string    `json:"surah_name_en,omitempty" db:"surah_name_en"`
}

type ReviewQueue struct {
	DueCount int          `json:"due_count"`
	Items    []AyahReview `json:"items"`
	// Earliest review still in the future, for scheduling a reminder (nil if none).
	NextDueAt *time.Time `json:"next_due_at"`
}

// NewAyahReview is the state of an ayah that has never been reviewed.
func NewAyahReview(surah, ayah int, now time.Time) AyahReview {
	return AyahReview{SurahNumber: surah, AyahNumber: ayah, Ease: 2.5, DueAt: now}
}

// scoreToQuality maps word accuracy (0..1) to an SM-2 quality grade (0..5).
func scoreToQuality(score float64) int {
	switch {
	case score >= 0.95:
		return 5
	case score >= 0.85:
		return 4
	case score >= 0.70:
		return 3
	case score >= 0.50:
		return 2
	case score > 0:
		return 1
	}
	return 0
}

// relearnDelay is how soon a failed ayah comes back, within the same day.
const relearnDelay = 10 * time.Minute

// ScheduleReview applies one recitation result to an ayah's review state (SM-2
// variant). A failed recitation (quality < 3) resets the streak and brings the
// ayah back in 10 minutes; a pass grows the interval 1 → 3 → interval×ease days.
func ScheduleReview(r AyahReview, score float64, now time.Time) AyahReview {
	q := scoreToQuality(score)
	s := score
	r.LastScore = &s

	if q < 3 {
		r.Repetitions = 0
		r.Lapses++
		r.IntervalDays = 0
		r.DueAt = now.Add(relearnDelay)
	} else {
		r.Repetitions++
		switch r.Repetitions {
		case 1:
			r.IntervalDays = 1
		case 2:
			r.IntervalDays = 3
		default:
			r.IntervalDays = int(math.Round(float64(r.IntervalDays) * r.Ease))
		}
		r.DueAt = now.Add(time.Duration(r.IntervalDays) * 24 * time.Hour)
	}

	d := float64(5 - q)
	r.Ease = math.Max(1.3, r.Ease+0.1-d*(0.08+d*0.02))
	return r
}

// LearnStats is the teaching overview shown in the admin panel.
type LearnStats struct {
	ActiveLearners7d int               `json:"active_learners_7d" db:"active_learners_7d"`
	Sessions7d       int               `json:"sessions_7d" db:"sessions_7d"`
	AvgScore7d       float64           `json:"avg_score_7d" db:"avg_score_7d"`
	DueReviews       int               `json:"due_reviews" db:"due_reviews"`
	Lessons          []LessonStat      `json:"lessons"`
	HardestWords     []WordMistakeStat `json:"hardest_words"`
}

type LessonStat struct {
	LessonID    int     `json:"lesson_id" db:"lesson_id"`
	Title       string  `json:"title" db:"title"`
	CourseTitle string  `json:"course_title" db:"course_title"`
	Learners    int     `json:"learners" db:"learners"`
	Attempts    int     `json:"attempts" db:"attempts"`
	AvgScore    float64 `json:"avg_score" db:"avg_score"`
	Completions int     `json:"completions" db:"completions"`
}

type WordMistakeStat struct {
	Word        string  `json:"word" db:"word"`
	SurahNumber int     `json:"surah_number" db:"surah_number"`
	AyahNumber  int     `json:"ayah_number" db:"ayah_number"`
	Misses      int     `json:"misses" db:"misses"`
	Seen        int     `json:"seen" db:"seen"`
	MissRate    float64 `json:"miss_rate" db:"miss_rate"`
}

// MistakeAyah is an ayah whose words the user keeps missing ("My mistakes").
type MistakeAyah struct {
	SurahNumber int    `json:"surah_number" db:"surah_number"`
	AyahNumber  int    `json:"ayah_number" db:"ayah_number"`
	Misses      int    `json:"misses" db:"misses"`
	SurahNameAr string `json:"surah_name_ar" db:"surah_name_ar"`
	SurahNameEn string `json:"surah_name_en" db:"surah_name_en"`
}

type LearnRepository interface {
	// Student side
	ListCourses(userID string, publishedOnly bool) ([]LearnCourse, error)
	ListLessons(userID string, courseID int) ([]LearnLesson, error)
	GetLesson(userID string, lessonID int) (*LearnLesson, error)
	SurahAyahCount(surah int) (int, error)
	SaveAttempts(userID string, lessonID *int, mode string, ayahs []AyahAttempt) error
	// UpsertLessonProgress records an attempt; a mode counts as done only when passed.
	UpsertLessonProgress(userID string, lessonID int, mode string, score float64, passed, completed bool) error
	GetReviews(userID string, keys [][2]int) (map[[2]int]AyahReview, error)
	SaveReviews(userID string, reviews []AyahReview) error
	DueReviews(userID string, now time.Time, limit int) (*ReviewQueue, error)
	AllReviews(userID string) (map[[2]int]AyahReview, error)
	SectionChallenges(userID string) (map[int]SectionChallenge, error)
	SaveChallenge(userID string, courseID int, score float64, passed bool) error
	// Mistakes lists the ayahs the user still stumbles on, most missed words first.
	Mistakes(userID string, limit int) ([]MistakeAyah, error)

	// Admin
	Stats(now time.Time) (*LearnStats, error)
	CreateCourse(c *LearnCourse) error
	UpdateCourse(c *LearnCourse) error
	DeleteCourse(id int) error
	CreateLesson(l *LearnLesson) error
	UpdateLesson(l *LearnLesson) error
	DeleteLesson(id int) error
}
