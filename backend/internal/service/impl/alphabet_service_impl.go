package impl

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type alphabetService struct {
	repo domain.AlphabetRepository
}

func NewAlphabetService(repo domain.AlphabetRepository) service.AlphabetService {
	return &alphabetService{repo: repo}
}

func (u *alphabetService) GetLessons(userID string) ([]domain.AlphabetLesson, error) {
	return u.repo.GetLessons(userID)
}

func (u *alphabetService) GetExercises(lessonID int) ([]domain.AlphabetExercise, error) {
	return u.repo.GetExercisesByLesson(lessonID)
}

func (u *alphabetService) SaveAttempt(userID string, exerciseID int, isCorrect bool, score float64, timeSpentMs int) error {
	exercise, err := u.repo.GetExerciseByID(exerciseID)
	if err != nil {
		return err
	}

	if err := u.repo.SaveAttempt(domain.ExerciseAttempt{
		UserID:      userID,
		ExerciseID:  exerciseID,
		LessonID:    exercise.LessonID,
		IsCorrect:   isCorrect,
		Score:       score,
		TimeSpentMs: timeSpentMs,
	}); err != nil {
		return err
	}

	exercises, err := u.repo.GetExercisesByLesson(exercise.LessonID)
	if err != nil {
		return err
	}
	return u.repo.UpsertLessonStatus(userID, exercise.LessonID, isCorrect, score, len(exercises))
}

// Administrative Operations

func (u *alphabetService) CreateLesson(l *domain.AlphabetLesson) error {
	return u.repo.CreateLesson(l)
}

func (u *alphabetService) UpdateLesson(l *domain.AlphabetLesson) error {
	return u.repo.UpdateLesson(l)
}

func (u *alphabetService) DeleteLesson(id int) error {
	return u.repo.DeleteLesson(id)
}

func (u *alphabetService) CreateExercise(ex *domain.AlphabetExercise) error {
	return u.repo.CreateExercise(ex)
}

func (u *alphabetService) UpdateExercise(ex *domain.AlphabetExercise) error {
	return u.repo.UpdateExercise(ex)
}

func (u *alphabetService) DeleteExercise(id int) error {
	return u.repo.DeleteExercise(id)
}
