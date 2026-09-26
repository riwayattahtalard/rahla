package domain

import "time"

type CircleAssignment struct {
	ID          int        `json:"id" db:"id"`
	CircleID    string     `json:"circle_id" db:"circle_id"`
	LessonID    int        `json:"lesson_id" db:"lesson_id"`
	LessonTitle string     `json:"lesson_title" db:"lesson_title"`
	SurahNumber int        `json:"surah_number" db:"surah_number"`
	AyahStart   int        `json:"ayah_start" db:"ayah_start"`
	AyahEnd     int        `json:"ayah_end" db:"ayah_end"`
	SurahNameEn string     `json:"surah_name_en" db:"surah_name_en"`
	SurahNameAr string     `json:"surah_name_ar" db:"surah_name_ar"`
	DueDate     *time.Time `json:"due_date" db:"due_date"`
	Note        string     `json:"note" db:"note"`
	CreatedAt   time.Time  `json:"created_at" db:"created_at"`

	// Class-wide numbers and, for the requesting member, their own status.
	MembersDone  int        `json:"members_done" db:"members_done"`
	MembersTotal int        `json:"members_total" db:"members_total"`
	MyBestScore  float64    `json:"my_best_score" db:"my_best_score"`
	MyDoneAt     *time.Time `json:"my_completed_at" db:"my_completed_at"`
}

// MemberReport is one student's progress on an assignment (teacher view).
type MemberReport struct {
	UserID      string     `json:"user_id" db:"user_id"`
	FullName    string     `json:"full_name" db:"full_name"`
	BestScore   float64    `json:"best_score" db:"best_score"`
	Attempts    int        `json:"attempts" db:"attempts"`
	ModesDone   []string   `json:"modes_done" db:"-"`
	CompletedAt *time.Time `json:"completed_at" db:"completed_at"`
	LastAttempt *time.Time `json:"last_attempt_at" db:"last_attempt_at"`
	MissedWords []string   `json:"missed_words" db:"-"`
}

type AssignmentReport struct {
	Assignment CircleAssignment `json:"assignment"`
	Members    []MemberReport   `json:"members"`
}

type AssignmentRepository interface {
	CircleOwner(circleID string) (string, error) // "" + NotFound when the circle doesn't exist
	IsMember(circleID, userID string) (bool, error)
	List(circleID, userID string) ([]CircleAssignment, error)
	Get(circleID string, id int) (*CircleAssignment, error)
	Create(a *CircleAssignment, by string) error
	Delete(circleID string, id int) error
	Report(circleID string, lessonID int) ([]MemberReport, error)
}
