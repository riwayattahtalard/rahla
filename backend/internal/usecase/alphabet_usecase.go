package usecase

import "github.com/username/quarn-backend/internal/domain"

type alphabetUseCase struct {
	repo domain.AlphabetRepository
}

func NewAlphabetUseCase(repo domain.AlphabetRepository) domain.AlphabetUseCase {
	return &alphabetUseCase{repo: repo}
}

func (u *alphabetUseCase) GetLessons(userID string) ([]domain.AlphabetLesson, error) {
	return u.repo.GetLessons(userID)
}

func (u *alphabetUseCase) GetExercises(lessonID int) ([]domain.AlphabetExercise, error) {
	return u.repo.GetExercisesByLesson(lessonID)
}

func (u *alphabetUseCase) SaveAttempt(userID string, exerciseID int, isCorrect bool, score float64, timeSpentMs int) error {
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

	exercises, _ := u.repo.GetExercisesByLesson(exercise.LessonID)
	return u.repo.UpsertLessonStatus(userID, exercise.LessonID, isCorrect, score, len(exercises))
}

// Administrative Operations

func (u *alphabetUseCase) CreateLesson(l *domain.AlphabetLesson) error {
	return u.repo.CreateLesson(l)
}

func (u *alphabetUseCase) UpdateLesson(l *domain.AlphabetLesson) error {
	return u.repo.UpdateLesson(l)
}

func (u *alphabetUseCase) DeleteLesson(id int) error {
	return u.repo.DeleteLesson(id)
}

func (u *alphabetUseCase) CreateExercise(ex *domain.AlphabetExercise) error {
	return u.repo.CreateExercise(ex)
}

func (u *alphabetUseCase) UpdateExercise(ex *domain.AlphabetExercise) error {
	return u.repo.UpdateExercise(ex)
}

func (u *alphabetUseCase) DeleteExercise(id int) error {
	return u.repo.DeleteExercise(id)
}
