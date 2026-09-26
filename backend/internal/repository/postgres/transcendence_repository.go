package postgres

import (
	"context"
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type transcendenceRepository struct {
	db *sqlx.DB
}

func NewTranscendenceRepository(db *sqlx.DB) domain.TranscendenceRepository {
	return &transcendenceRepository{db: db}
}

// Habits
func (r *transcendenceRepository) CreateHabit(ctx context.Context, habit *domain.Habit) error {
	query := `
		INSERT INTO habits (user_id, title, description, frequency, goal_value, unit, icon, color, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		RETURNING id
	`
	return r.db.QueryRowContext(ctx, query,
		habit.UserID, habit.Title, habit.Description, habit.Frequency,
		habit.GoalValue, habit.Unit, habit.Icon, habit.Color, time.Now(), time.Now(),
	).Scan(&habit.ID)
}

func (r *transcendenceRepository) GetUserHabits(ctx context.Context, userID string) ([]domain.Habit, error) {
	query := `SELECT id, user_id, title, description, frequency, goal_value, unit, icon, color, created_at FROM habits WHERE user_id = $1`
	rows, err := r.db.QueryContext(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var habits []domain.Habit
	for rows.Next() {
		var h domain.Habit
		var uid string
		if err := rows.Scan(&h.ID, &uid, &h.Title, &h.Description, &h.Frequency, &h.GoalValue, &h.Unit, &h.Icon, &h.Color, &h.CreatedAt); err != nil {
			return nil, err
		}
		habits = append(habits, h)
	}
	return habits, rows.Err()
}

func (r *transcendenceRepository) LogHabit(ctx context.Context, log *domain.HabitLog) error {
	// Only the habit's owner may log on it: habit ids are sequential, so an
	// unchecked id let users write into other people's habits.
	query := `
		INSERT INTO habit_logs (habit_id, user_id, value, date, created_at)
		SELECT $1, $2, $3, $4, $5
		WHERE EXISTS (SELECT 1 FROM habits WHERE id = $1 AND user_id = $2)
		ON CONFLICT (habit_id, date) DO UPDATE SET value = habit_logs.value + EXCLUDED.value
	`
	res, err := r.db.ExecContext(ctx, query, log.HabitID, log.UserID, log.Value, log.Date, time.Now())
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return apperror.NotFound("habit not found")
	}
	return nil
}

// Tafsir
func (r *transcendenceRepository) SaveTafsirInsight(ctx context.Context, insight *domain.TafsirInsight) error {
	query := `
		INSERT INTO tafsir_insights (surah_number, ayah_number, user_id, prompt, insight, source, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id
	`
	return r.db.QueryRowContext(ctx, query,
		insight.SurahNumber, insight.AyahNumber, insight.UserID, insight.Prompt, insight.Insight, insight.Source, time.Now(),
	).Scan(&insight.ID)
}

// Pulse
func (r *transcendenceRepository) CreatePulseEvent(ctx context.Context, event *domain.PulseEvent) error {
	query := `INSERT INTO pulse_events (type, value, country, created_at) VALUES ($1, $2, $3, $4)`
	_, err := r.db.ExecContext(ctx, query, event.Type, event.Value, event.Country, time.Now())
	return err
}

// Tajweed
func (r *transcendenceRepository) SaveTajweedAnalysis(ctx context.Context, analysis *domain.TajweedAnalysis) error {
	query := `
		INSERT INTO tajweed_analyses (user_id, surah_num, ayah_num, score, feedback, audio_url, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id
	`
	return r.db.QueryRowContext(ctx, query,
		analysis.UserID, analysis.SurahNum, analysis.AyahNum, analysis.Score, analysis.Feedback, analysis.AudioURL, time.Now(),
	).Scan(&analysis.ID)
}

func (r *transcendenceRepository) GetGlobalPulse(ctx context.Context) (map[string]int, error) {
	query := `SELECT type, SUM(value) FROM pulse_events WHERE created_at > $1 GROUP BY type`
	rows, err := r.db.QueryContext(ctx, query, time.Now().Add(-24*time.Hour))
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	res := make(map[string]int)
	for rows.Next() {
		var t string
		var v int
		if err := rows.Scan(&t, &v); err != nil {
			return nil, err
		}
		res[t] = v
	}
	return res, rows.Err()
}
