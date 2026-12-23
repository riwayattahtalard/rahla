package postgres

import (
	"database/sql"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type idempotencyRepository struct{ db *sqlx.DB }

func NewIdempotencyRepository(db *sqlx.DB) domain.IdempotencyRepository {
	return &idempotencyRepository{db: db}
}

func (r *idempotencyRepository) Begin(userID, key, path string) (bool, int, []byte, error) {
	res, err := r.db.Exec(`INSERT INTO idempotency_keys (user_id, key, path) VALUES ($1, $2, $3)
		ON CONFLICT (user_id, key) DO NOTHING`, userID, key, path)
	if err != nil {
		return false, 0, nil, err
	}
	if n, _ := res.RowsAffected(); n == 1 {
		return true, 0, nil, nil
	}
	var status int
	var body []byte
	err = r.db.QueryRow(`SELECT status, body FROM idempotency_keys WHERE user_id = $1 AND key = $2`, userID, key).Scan(&status, &body)
	if err == sql.ErrNoRows { // released meanwhile: let the caller retry
		return false, 0, nil, nil
	}
	return false, status, body, err
}

func (r *idempotencyRepository) Finish(userID, key string, status int, body []byte) error {
	_, err := r.db.Exec(`UPDATE idempotency_keys SET status = $3, body = $4 WHERE user_id = $1 AND key = $2`, userID, key, status, body)
	return err
}

func (r *idempotencyRepository) Release(userID, key string) error {
	_, err := r.db.Exec(`DELETE FROM idempotency_keys WHERE user_id = $1 AND key = $2`, userID, key)
	return err
}

func (r *idempotencyRepository) Prune() error {
	_, err := r.db.Exec(`DELETE FROM idempotency_keys WHERE created_at < now() - interval '14 days'`)
	return err
}
