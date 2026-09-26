package postgres

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type alphabetRepository struct {
	db *sqlx.DB
}

func NewAlphabetRepository(db *sqlx.DB) domain.AlphabetRepository {
	return &alphabetRepository{db: db}
}

func (r *alphabetRepository) GetLessons(userID string) ([]domain.AlphabetLesson, error) {
	rows, err := r.db.Query(`
		SELECT
			l.id, l.title, l.description, l.order_index, l.difficulty,
			COALESCE(l.letter_focus, ''),
			COUNT(e.id) AS total_exercises,
			COALESCE(s.exercises_done, 0),
			s.best_score,
			s.completed_at
		FROM alphabet_lessons l
		LEFT JOIN alphabet_exercises e ON e.lesson_id = l.id
		LEFT JOIN user_lesson_status s ON s.lesson_id = l.id AND s.user_id = NULLIF($1, '')::uuid
		GROUP BY l.id, l.title, l.description, l.order_index, l.difficulty, l.letter_focus,
		         s.exercises_done, s.best_score, s.completed_at
		ORDER BY l.order_index
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var lessons []domain.AlphabetLesson
	for rows.Next() {
		var l domain.AlphabetLesson
		var bestScore sql.NullFloat64
		var completedAt sql.NullTime
		if err := rows.Scan(
			&l.ID, &l.Title, &l.Description, &l.OrderIndex, &l.Difficulty, &l.LetterFocus,
			&l.TotalExercises, &l.DoneExercises, &bestScore, &completedAt,
		); err != nil {
			return nil, err
		}
		if bestScore.Valid {
			l.BestScore = &bestScore.Float64
		}
		if completedAt.Valid {
			t := completedAt.Time
			l.CompletedAt = &t
		}
		lessons = append(lessons, l)
	}
	return lessons, rows.Err()
}

func (r *alphabetRepository) GetExercisesByLesson(lessonID int) ([]domain.AlphabetExercise, error) {
	rows, err := r.db.Query(`
		SELECT id, lesson_id, type, order_index, question,
		       COALESCE(expected_text, ''), COALESCE(options, '[]'::jsonb), points
		FROM alphabet_exercises
		WHERE lesson_id = $1
		ORDER BY order_index
	`, lessonID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var exercises []domain.AlphabetExercise
	for rows.Next() {
		var ex domain.AlphabetExercise
		var opts []byte
		if err := rows.Scan(
			&ex.ID, &ex.LessonID, &ex.Type, &ex.OrderIndex,
			&ex.Question, &ex.ExpectedText, &opts, &ex.Points,
		); err != nil {
			return nil, err
		}
		if opts != nil {
			ex.Options = json.RawMessage(opts)
		}
		exercises = append(exercises, ex)
	}
	return exercises, rows.Err()
}

func (r *alphabetRepository) GetExerciseByID(id int) (*domain.AlphabetExercise, error) {
	var ex domain.AlphabetExercise
	var opts []byte
	err := r.db.QueryRow(`
		SELECT id, lesson_id, type, order_index, question,
		       COALESCE(expected_text, ''), COALESCE(options, '[]'::jsonb), points
		FROM alphabet_exercises
		WHERE id = $1
	`, id).Scan(
		&ex.ID, &ex.LessonID, &ex.Type, &ex.OrderIndex,
		&ex.Question, &ex.ExpectedText, &opts, &ex.Points,
	)
	if err != nil {
		return nil, err
	}
	if opts != nil {
		ex.Options = json.RawMessage(opts)
	}
	return &ex, nil
}

func (r *alphabetRepository) SaveAttempt(a domain.ExerciseAttempt) error {
	// The attempt number is computed in the same statement (a separate SELECT was racy and its error ignored).
	_, err := r.db.Exec(`
		INSERT INTO user_exercise_progress
		  (user_id, exercise_id, lesson_id, is_correct, score, time_spent_ms, attempt_number)
		SELECT $1, $2, $3, $4, $5, $6, COUNT(*) + 1
		FROM user_exercise_progress WHERE user_id = $1 AND exercise_id = $2
	`, a.UserID, a.ExerciseID, a.LessonID, a.IsCorrect, a.Score, a.TimeSpentMs)
	return err
}

func (r *alphabetRepository) UpsertLessonStatus(userID string, lessonID int, exerciseDone bool, score float64, total int) error {
	var newDone int
	if err := r.db.QueryRow(`
		SELECT COUNT(DISTINCT exercise_id)
		FROM user_exercise_progress
		WHERE user_id = $1 AND lesson_id = $2 AND is_correct = true
	`, userID, lessonID).Scan(&newDone); err != nil {
		return err
	}

	var completedAt *time.Time
	if newDone >= total && total > 0 {
		now := time.Now()
		completedAt = &now
	}

	_, err := r.db.Exec(`
		INSERT INTO user_lesson_status (user_id, lesson_id, exercises_total, exercises_done, best_score, completed_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (user_id, lesson_id) DO UPDATE SET
			exercises_total = EXCLUDED.exercises_total,
			exercises_done  = GREATEST(user_lesson_status.exercises_done, EXCLUDED.exercises_done),
			best_score      = GREATEST(COALESCE(user_lesson_status.best_score, 0), EXCLUDED.best_score),
			completed_at    = COALESCE(user_lesson_status.completed_at, EXCLUDED.completed_at)
	`, userID, lessonID, total, newDone, score, completedAt)
	return err
}

// Administrative Operations

func (r *alphabetRepository) CreateLesson(l *domain.AlphabetLesson) error {
	return r.db.QueryRow(`
		INSERT INTO alphabet_lessons (title, description, order_index, difficulty, letter_focus)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id
	`, l.Title, l.Description, l.OrderIndex, l.Difficulty, l.LetterFocus).Scan(&l.ID)
}

func (r *alphabetRepository) UpdateLesson(l *domain.AlphabetLesson) error {
	_, err := r.db.Exec(`
		UPDATE alphabet_lessons 
		SET title = $1, description = $2, order_index = $3, difficulty = $4, letter_focus = $5
		WHERE id = $6
	`, l.Title, l.Description, l.OrderIndex, l.Difficulty, l.LetterFocus, l.ID)
	return err
}

func (r *alphabetRepository) DeleteLesson(id int) error {
	_, err := r.db.Exec(`DELETE FROM alphabet_lessons WHERE id = $1`, id)
	return err
}

func (r *alphabetRepository) CreateExercise(ex *domain.AlphabetExercise) error {
	return r.db.QueryRow(`
		INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id
	`, ex.LessonID, ex.Type, ex.OrderIndex, ex.Question, ex.ExpectedText, ex.Options, ex.Points).Scan(&ex.ID)
}

func (r *alphabetRepository) UpdateExercise(ex *domain.AlphabetExercise) error {
	_, err := r.db.Exec(`
		UPDATE alphabet_exercises 
		SET type = $1, order_index = $2, question = $3, expected_text = $4, options = $5, points = $6
		WHERE id = $7
	`, ex.Type, ex.OrderIndex, ex.Question, ex.ExpectedText, ex.Options, ex.Points, ex.ID)
	return err
}

func (r *alphabetRepository) DeleteExercise(id int) error {
	_, err := r.db.Exec(`DELETE FROM alphabet_exercises WHERE id = $1`, id)
	return err
}
