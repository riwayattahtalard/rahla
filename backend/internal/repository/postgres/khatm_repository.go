package postgres

import (
	"database/sql"
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type khatmRepository struct {
	db *sqlx.DB
}

func NewKhatmRepository(db *sqlx.DB) domain.KhatmRepository {
	return &khatmRepository{db: db}
}

func (r *khatmRepository) Active(userID string) (*domain.KhatmPlan, error) {
	var p domain.KhatmPlan
	err := r.db.Get(&p, `SELECT id, user_id, days, start_date, is_active, completed_at
		FROM khatm_plans WHERE user_id = $1 AND is_active`, userID)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("active khatm: %w", err)
	}
	return &p, nil
}

func (r *khatmRepository) Create(userID string, days int, start time.Time) (*domain.KhatmPlan, error) {
	tx, err := r.db.Beginx()
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	if _, err := tx.Exec(`UPDATE khatm_plans SET is_active = false WHERE user_id = $1 AND is_active`, userID); err != nil {
		return nil, err
	}
	var p domain.KhatmPlan
	if err := tx.Get(&p, `INSERT INTO khatm_plans (user_id, days, start_date) VALUES ($1, $2, $3)
		RETURNING id, user_id, days, start_date, is_active, completed_at`, userID, days, start); err != nil {
		return nil, fmt.Errorf("create khatm: %w", err)
	}
	return &p, tx.Commit()
}

func (r *khatmRepository) Deactivate(userID string) error {
	_, err := r.db.Exec(`UPDATE khatm_plans SET is_active = false WHERE user_id = $1 AND is_active`, userID)
	return err
}

func (r *khatmRepository) DoneDays(planID int) (map[int]bool, error) {
	var days []int
	if err := r.db.Select(&days, `SELECT day_index FROM khatm_days WHERE plan_id = $1`, planID); err != nil {
		return nil, err
	}
	out := make(map[int]bool, len(days))
	for _, d := range days {
		out[d] = true
	}
	return out, nil
}

func (r *khatmRepository) SetDone(planID, day int, done bool) error {
	var err error
	if done {
		_, err = r.db.Exec(`INSERT INTO khatm_days (plan_id, day_index) VALUES ($1, $2) ON CONFLICT DO NOTHING`, planID, day)
	} else {
		_, err = r.db.Exec(`DELETE FROM khatm_days WHERE plan_id = $1 AND day_index = $2`, planID, day)
	}
	return err
}

func (r *khatmRepository) Complete(planID int) error {
	_, err := r.db.Exec(`UPDATE khatm_plans SET completed_at = COALESCE(completed_at, NOW()) WHERE id = $1`, planID)
	return err
}

// PageBounds returns the first ayah of fromPage and the last ayah of toPage.
func (r *khatmRepository) PageBounds(fromPage, toPage int) (*domain.AyahRef, *domain.AyahRef, error) {
	var start, end domain.AyahRef
	q := `SELECT a.surah_number, a.number_in_surah, s.name_en, s.name_ar
		FROM ayahs a JOIN surahs s ON s.number = a.surah_number
		WHERE a.page_number = $1
		ORDER BY a.surah_number %s, a.number_in_surah %s LIMIT 1`
	if err := r.db.Get(&start, fmt.Sprintf(q, "ASC", "ASC"), fromPage); err != nil {
		return nil, nil, fmt.Errorf("page %d start: %w", fromPage, err)
	}
	if err := r.db.Get(&end, fmt.Sprintf(q, "DESC", "DESC"), toPage); err != nil {
		return nil, nil, fmt.Errorf("page %d end: %w", toPage, err)
	}
	return &start, &end, nil
}
