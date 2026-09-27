package postgres

import (
	"database/sql"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type kidsRepository struct {
	db *sqlx.DB
}

func NewKidsRepository(db *sqlx.DB) domain.KidsRepository {
	return &kidsRepository{db: db}
}

func (r *kidsRepository) ListKids(parentID string) ([]domain.KidProfile, error) {
	kids := []domain.KidProfile{}
	err := r.db.Select(&kids, `SELECT id, parent_id, name, avatar, created_at
		FROM kid_profiles WHERE parent_id = $1 ORDER BY created_at, id`, parentID)
	return kids, err
}

func (r *kidsRepository) GetKid(id int) (*domain.KidProfile, error) {
	var k domain.KidProfile
	err := r.db.Get(&k, `SELECT id, parent_id, name, avatar, created_at FROM kid_profiles WHERE id = $1`, id)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &k, nil
}

func (r *kidsRepository) CountKids(parentID string) (int, error) {
	var n int
	err := r.db.Get(&n, `SELECT COUNT(*) FROM kid_profiles WHERE parent_id = $1`, parentID)
	return n, err
}

func (r *kidsRepository) CreateKid(k *domain.KidProfile) error {
	return r.db.QueryRow(`INSERT INTO kid_profiles (parent_id, name, avatar) VALUES ($1, $2, $3)
		RETURNING id, created_at`, k.ParentID, k.Name, k.Avatar).Scan(&k.ID, &k.CreatedAt)
}

func (r *kidsRepository) UpdateKid(k *domain.KidProfile) error {
	_, err := r.db.Exec(`UPDATE kid_profiles SET name = $1, avatar = $2 WHERE id = $3`, k.Name, k.Avatar, k.ID)
	return err
}

func (r *kidsRepository) DeleteKid(id int) error {
	_, err := r.db.Exec(`DELETE FROM kid_profiles WHERE id = $1`, id)
	return err
}

func (r *kidsRepository) Progress(kidID int) ([]domain.KidLessonProgress, error) {
	progress := []domain.KidLessonProgress{}
	err := r.db.Select(&progress, `SELECT lesson_key, stars, attempts, completed_at, updated_at
		FROM kid_lesson_progress WHERE kid_id = $1`, kidID)
	return progress, err
}

func (r *kidsRepository) SaveProgress(kidID int, lessonKey string, stars int) (*domain.KidLessonProgress, error) {
	var p domain.KidLessonProgress
	err := r.db.Get(&p, `
		INSERT INTO kid_lesson_progress (kid_id, lesson_key, stars) VALUES ($1, $2, $3)
		ON CONFLICT (kid_id, lesson_key) DO UPDATE SET
			stars = GREATEST(kid_lesson_progress.stars, EXCLUDED.stars),
			attempts = kid_lesson_progress.attempts + 1,
			updated_at = CURRENT_TIMESTAMP
		RETURNING lesson_key, stars, attempts, completed_at, updated_at`, kidID, lessonKey, stars)
	if err != nil {
		return nil, err
	}
	return &p, nil
}
