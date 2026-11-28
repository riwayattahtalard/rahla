package domain

import "time"

// CircleKhatm is a khatm shared by a circle: the 30 juz are split between
// its members, each one takes a juz and marks it read.
type CircleKhatm struct {
	ID          int               `json:"id" db:"id"`
	CircleID    string            `json:"circle_id" db:"circle_id"`
	Title       string            `json:"title" db:"title"`
	CreatedBy   *string           `json:"created_by" db:"created_by"`
	CreatedAt   time.Time         `json:"created_at" db:"created_at"`
	CompletedAt *time.Time        `json:"completed_at" db:"completed_at"`
	Parts       []CircleKhatmPart `json:"parts"`
}

type CircleKhatmPart struct {
	KhatmID   int        `json:"-" db:"khatm_id"`
	Juz       int        `json:"juz" db:"juz"`
	UserID    *string    `json:"user_id" db:"user_id"`
	UserName  string     `json:"user_name" db:"user_name"`
	ClaimedAt *time.Time `json:"claimed_at" db:"claimed_at"`
	DoneAt    *time.Time `json:"done_at" db:"done_at"`
}

// MaxActiveCircleKhatms: circles can run a few at once (one per week of
// Ramadan, say), not an unbounded list.
const MaxActiveCircleKhatms = 3

type CircleKhatmRepository interface {
	// List: the circle's unfinished khatms and the last finished ones, newest first.
	List(circleID string) ([]CircleKhatm, error)
	Get(id int) (*CircleKhatm, error) // apperror NotFound when missing
	CountActive(circleID string) (int, error)
	Create(circleID, userID, title string) (*CircleKhatm, error)
	Delete(id int) error
	// Claim gives an unclaimed juz to userID; false when someone has it already.
	Claim(id, juz int, userID string) (bool, error)
	// Release frees userID's juz (and its "done" mark).
	Release(id, juz int, userID string) error
	// SetDone marks userID's juz read (or not); false when it isn't theirs.
	SetDone(id, juz int, userID string, done bool) (bool, error)
	// CompleteIfFull sets completed_at once all 30 juz are read; true when it did now.
	CompleteIfFull(id int) (bool, error)
}
