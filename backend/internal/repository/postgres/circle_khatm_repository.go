package postgres

import (
	"database/sql"
	"fmt"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type circleKhatmRepository struct {
	db *sqlx.DB
}

func NewCircleKhatmRepository(db *sqlx.DB) domain.CircleKhatmRepository {
	return &circleKhatmRepository{db: db}
}

const circleKhatmColumns = `id, circle_id::text AS circle_id, title, created_by::text AS created_by, created_at, completed_at`

// parts loads the 30 juz of each khatm, with the reader's name.
func (r *circleKhatmRepository) parts(list []domain.CircleKhatm) error {
	if len(list) == 0 {
		return nil
	}
	ids := make([]int, len(list))
	byID := make(map[int]*domain.CircleKhatm, len(list))
	for i := range list {
		ids[i] = list[i].ID
		list[i].Parts = []domain.CircleKhatmPart{}
		byID[list[i].ID] = &list[i]
	}
	query, args, err := sqlx.In(`SELECT p.khatm_id, p.juz, p.user_id::text AS user_id, COALESCE(u.full_name, '') AS user_name,
			p.claimed_at, p.done_at
		FROM circle_khatm_parts p LEFT JOIN users u ON u.id = p.user_id
		WHERE p.khatm_id IN (?) ORDER BY p.khatm_id, p.juz`, ids)
	if err != nil {
		return err
	}
	var parts []domain.CircleKhatmPart
	if err := r.db.Select(&parts, r.db.Rebind(query), args...); err != nil {
		return fmt.Errorf("circle khatm parts: %w", err)
	}
	for _, p := range parts {
		k := byID[p.KhatmID]
		k.Parts = append(k.Parts, p)
	}
	return nil
}

func (r *circleKhatmRepository) List(circleID string) ([]domain.CircleKhatm, error) {
	list := []domain.CircleKhatm{}
	err := r.db.Select(&list, `SELECT `+circleKhatmColumns+` FROM circle_khatms
		WHERE circle_id = $1::uuid AND (completed_at IS NULL OR completed_at > NOW() - INTERVAL '60 days')
		ORDER BY completed_at IS NULL DESC, created_at DESC LIMIT 10`, circleID)
	if err != nil {
		return nil, fmt.Errorf("circle khatms: %w", err)
	}
	return list, r.parts(list)
}

func (r *circleKhatmRepository) Get(id int) (*domain.CircleKhatm, error) {
	var k domain.CircleKhatm
	err := r.db.Get(&k, `SELECT `+circleKhatmColumns+` FROM circle_khatms WHERE id = $1`, id)
	if err == sql.ErrNoRows {
		return nil, apperror.NotFound("khatm not found")
	}
	if err != nil {
		return nil, err
	}
	list := []domain.CircleKhatm{k}
	if err := r.parts(list); err != nil {
		return nil, err
	}
	return &list[0], nil
}

func (r *circleKhatmRepository) CountActive(circleID string) (int, error) {
	var n int
	err := r.db.Get(&n, `SELECT COUNT(*) FROM circle_khatms WHERE circle_id = $1::uuid AND completed_at IS NULL`, circleID)
	return n, err
}

func (r *circleKhatmRepository) Create(circleID, userID, title string) (*domain.CircleKhatm, error) {
	tx, err := r.db.Beginx()
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	var id int
	if err := tx.QueryRow(`INSERT INTO circle_khatms (circle_id, title, created_by) VALUES ($1::uuid, $2, $3::uuid) RETURNING id`,
		circleID, title, userID).Scan(&id); err != nil {
		return nil, fmt.Errorf("create circle khatm: %w", err)
	}
	if _, err := tx.Exec(`INSERT INTO circle_khatm_parts (khatm_id, juz) SELECT $1, g FROM generate_series(1, 30) g`, id); err != nil {
		return nil, fmt.Errorf("create circle khatm parts: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	return r.Get(id)
}

func (r *circleKhatmRepository) Delete(id int) error {
	_, err := r.db.Exec(`DELETE FROM circle_khatms WHERE id = $1`, id)
	return err
}

func (r *circleKhatmRepository) Claim(id, juz int, userID string) (bool, error) {
	res, err := r.db.Exec(`UPDATE circle_khatm_parts SET user_id = $3::uuid, claimed_at = NOW(), done_at = NULL
		WHERE khatm_id = $1 AND juz = $2 AND user_id IS NULL`, id, juz, userID)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n == 1, nil
}

func (r *circleKhatmRepository) Release(id, juz int, userID string) error {
	_, err := r.db.Exec(`UPDATE circle_khatm_parts SET user_id = NULL, claimed_at = NULL, done_at = NULL
		WHERE khatm_id = $1 AND juz = $2 AND user_id = $3::uuid`, id, juz, userID)
	return err
}

func (r *circleKhatmRepository) SetDone(id, juz int, userID string, done bool) (bool, error) {
	res, err := r.db.Exec(`UPDATE circle_khatm_parts SET done_at = CASE WHEN $4 THEN NOW() ELSE NULL END
		WHERE khatm_id = $1 AND juz = $2 AND user_id = $3::uuid`, id, juz, userID, done)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n == 1, nil
}

func (r *circleKhatmRepository) CompleteIfFull(id int) (bool, error) {
	res, err := r.db.Exec(`UPDATE circle_khatms SET completed_at = NOW()
		WHERE id = $1 AND completed_at IS NULL
		  AND (SELECT COUNT(*) FROM circle_khatm_parts WHERE khatm_id = $1 AND done_at IS NOT NULL) = 30`, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n == 1, nil
}
