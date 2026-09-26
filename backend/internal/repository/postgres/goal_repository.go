package postgres

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type goalRepository struct {
	db *sqlx.DB
}

func NewGoalRepository(db *sqlx.DB) domain.GoalRepository {
	return &goalRepository{db: db}
}

func (r *goalRepository) Upsert(goal *domain.Goal) error {
	query := `
		INSERT INTO user_goals (user_id, goal_type, target_value, frequency)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id, goal_type) DO UPDATE 
		SET target_value = EXCLUDED.target_value, frequency = EXCLUDED.frequency
	`
	_, err := r.db.Exec(query, goal.UserID, goal.GoalType, goal.TargetValue, goal.Frequency)
	return err
}

func (r *goalRepository) GetByUserID(userID string) ([]domain.Goal, error) {
	query := `SELECT id, user_id, goal_type, target_value, frequency, current_streak, max_streak, last_completed_at, created_at 
	          FROM user_goals WHERE user_id = $1`
	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var goals []domain.Goal
	for rows.Next() {
		var g domain.Goal
		if err := rows.Scan(&g.ID, &g.UserID, &g.GoalType, &g.TargetValue, &g.Frequency, &g.CurrentStreak, &g.MaxStreak, &g.LastCompletedAt, &g.CreatedAt); err != nil {
			return nil, err
		}
		goals = append(goals, g)
	}
	return goals, rows.Err()
}

func (r *goalRepository) Delete(userID, goalType string) error {
	_, err := r.db.Exec("DELETE FROM user_goals WHERE user_id = $1 AND goal_type = $2", userID, goalType)
	return err
}

func (r *goalRepository) UpdateStreak(userID, goalType string) error {
	query := `
		UPDATE user_goals 
		SET current_streak = current_streak + 1,
		    max_streak = GREATEST(max_streak, current_streak + 1),
		    last_completed_at = CURRENT_TIMESTAMP
		WHERE user_id = $1 AND goal_type = $2
	`
	_, err := r.db.Exec(query, userID, goalType)
	return err
}
