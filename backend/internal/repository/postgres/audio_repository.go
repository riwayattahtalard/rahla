package postgres

import (
	"database/sql"
	"github.com/username/quarn-backend/internal/domain"
)

type audioRepository struct {
	db *sql.DB
}

func NewAudioRepository(db *sql.DB) domain.AudioRepository {
	return &audioRepository{db: db}
}

func (r *audioRepository) GetByEntity(entityType string, entityID string) (*domain.AudioMetadata, error) {
	query := `
		SELECT id, entity_type, entity_id, reciter_name, file_url, file_size, duration, format, created_at
		FROM audio_metadata
		WHERE entity_type = $1 AND entity_id = $2
		LIMIT 1
	`
	var audio domain.AudioMetadata
	err := r.db.QueryRow(query, entityType, entityID).Scan(
		&audio.ID,
		&audio.EntityType,
		&audio.EntityID,
		&audio.ReciterName,
		&audio.FileURL,
		&audio.FileSize,
		&audio.Duration,
		&audio.Format,
		&audio.CreatedAt,
	)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &audio, nil
}

func (r *audioRepository) Create(audio *domain.AudioMetadata) error {
	query := `
		INSERT INTO audio_metadata (entity_type, entity_id, reciter_name, file_url, file_size, duration, format)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id, created_at
	`
	return r.db.QueryRow(
		query,
		audio.EntityType,
		audio.EntityID,
		audio.ReciterName,
		audio.FileURL,
		audio.FileSize,
		audio.Duration,
		audio.Format,
	).Scan(&audio.ID, &audio.CreatedAt)
}
