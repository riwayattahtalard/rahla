package domain

import (
	"encoding/json"
	"time"
)

type AlphabetLesson struct {
	ID             int        `json:"id"`
	Title          string     `json:"title"`
	Description    string     `json:"description"`
	OrderIndex     int        `json:"order_index"`
	Difficulty     string     `json:"difficulty"` // "beginner", "intermediate", "advanced"
	LetterFocus    string     `json:"letter_focus"`
	TotalExercises int        `json:"total_exercises"`
	DoneExercises  int        `json:"done_exercises,omitempty"`
	BestScore      *float64   `json:"best_score,omitempty"`
	CompletedAt    *time.Time `json:"completed_at,omitempty"`
}

type AlphabetExercise struct {
	ID           int             `json:"id"`
	LessonID     int             `json:"lesson_id"`
	Type         string          `json:"type"` // "recognition", "writing", "speaking"
	OrderIndex   int             `json:"order_index"`
	Question     string          `json:"question"`
	ExpectedText string          `json:"expected_text,omitempty"`
	Options      json.RawMessage `json:"options,omitempty"`
	Points       int             `json:"points"`
}

type ExerciseAttempt struct {
	UserID      string
	ExerciseID  int
	LessonID    int
	IsCorrect   bool
	Score       float64
	TimeSpentMs int
}

type AlphabetRepository interface {
	GetLessons(userID string) ([]AlphabetLesson, error)
	GetExercisesByLesson(lessonID int) ([]AlphabetExercise, error)
	GetExerciseByID(id int) (*AlphabetExercise, error)
	SaveAttempt(attempt ExerciseAttempt) error
	UpsertLessonStatus(userID string, lessonID int, exerciseDone bool, score float64, total int) error
	
	// Administrative Operations
	CreateLesson(lesson *AlphabetLesson) error
	UpdateLesson(lesson *AlphabetLesson) error
	DeleteLesson(id int) error
	CreateExercise(ex *AlphabetExercise) error
	UpdateExercise(ex *AlphabetExercise) error
	DeleteExercise(id int) error
}

type AlphabetUseCase interface {
	GetLessons(userID string) ([]AlphabetLesson, error)
	GetExercises(lessonID int) ([]AlphabetExercise, error)
	SaveAttempt(userID string, exerciseID int, isCorrect bool, score float64, timeSpentMs int) error
	
	// Administrative Operations
	CreateLesson(lesson *AlphabetLesson) error
	UpdateLesson(lesson *AlphabetLesson) error
	DeleteLesson(id int) error
	CreateExercise(ex *AlphabetExercise) error
	UpdateExercise(ex *AlphabetExercise) error
	DeleteExercise(id int) error
}
