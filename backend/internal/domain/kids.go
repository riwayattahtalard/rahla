package domain

import "time"

// KidProfile is a child learning in kids mode. Children have no account:
// the profile belongs to the parent's account.
type KidProfile struct {
	ID        int       `json:"id" db:"id"`
	ParentID  string    `json:"-" db:"parent_id"`
	Name      string    `json:"name" db:"name"`
	Avatar    string    `json:"avatar" db:"avatar"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
}

// KidLessonProgress is the best result of a child on one Qaida lesson.
type KidLessonProgress struct {
	LessonKey   string    `json:"lesson_key" db:"lesson_key"`
	Stars       int       `json:"stars" db:"stars"`
	Attempts    int       `json:"attempts" db:"attempts"`
	CompletedAt time.Time `json:"completed_at" db:"completed_at"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"` // last time it was played
}

// KidSummary is what the parent sees in the profile list.
type KidSummary struct {
	KidProfile
	Stars       int      `json:"stars"`
	LessonsDone int      `json:"lessons_done"`
	Lessons     int      `json:"lessons_total"`
	Stickers    []string `json:"stickers"`
	// This week (last 7 days): lessons played and stars earned, for the parent's summary.
	WeekLessons int `json:"week_lessons"`
	WeekStars   int `json:"week_stars"`
}

// LessonResult answers a finished lesson.
type LessonResult struct {
	Progress      KidLessonProgress `json:"progress"`
	EarnedSticker string            `json:"earned_sticker,omitempty"` // set when this lesson completed a unit for the first time
}

// Kids profile limits.
const (
	MaxKidsPerParent = 6
	MaxKidNameLength = 40
)

// KidAvatars are the animals a child can pick (the app draws them).
var KidAvatars = map[string]bool{
	"cat": true, "lion": true, "rabbit": true, "owl": true,
	"turtle": true, "fox": true, "bear": true, "panda": true,
}

type KidsRepository interface {
	ListKids(parentID string) ([]KidProfile, error)
	GetKid(id int) (*KidProfile, error) // nil, nil when not found
	CountKids(parentID string) (int, error)
	CreateKid(k *KidProfile) error
	UpdateKid(k *KidProfile) error
	DeleteKid(id int) error
	Progress(kidID int) ([]KidLessonProgress, error)
	// SaveProgress records a finished lesson, keeping the best stars.
	SaveProgress(kidID int, lessonKey string, stars int) (*KidLessonProgress, error)
}
