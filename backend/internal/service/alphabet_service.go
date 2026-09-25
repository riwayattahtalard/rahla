package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

type AlphabetService interface {
	GetLessons(userID string) ([]domain.AlphabetLesson, error)
	GetExercises(lessonID int) ([]domain.AlphabetExercise, error)
	SaveAttempt(userID string, exerciseID int, isCorrect bool, score float64, timeSpentMs int) error
	
	// Administrative Operations
	CreateLesson(lesson *domain.AlphabetLesson) error
	UpdateLesson(lesson *domain.AlphabetLesson) error
	DeleteLesson(id int) error
	CreateExercise(ex *domain.AlphabetExercise) error
	UpdateExercise(ex *domain.AlphabetExercise) error
	DeleteExercise(id int) error
}
