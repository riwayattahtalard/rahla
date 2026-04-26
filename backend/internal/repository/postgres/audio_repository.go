package postgres

import (
	"database/sql"
	"fmt"
	"log"
	"strings"

	"github.com/username/quarn-backend/internal/domain"
)

type audioRepository struct {
	db *sql.DB
}

func NewAudioRepository(db *sql.DB) domain.AudioRepository {
	return &audioRepository{db: db}
}

func (r *audioRepository) GetByEntity(entityType string, entityID string, reciterID int) (*domain.AudioMetadata, error) {
	query := `
		SELECT id, entity_type, entity_id, reciter_id, reciter_name, file_url, file_size, duration, format, created_at
		FROM audio_metadata
		WHERE entity_type = $1 AND entity_id = $2
	`
	
	var args []interface{}
	args = append(args, entityType, entityID)

	if reciterID > 0 {
		query += " AND reciter_id = $3"
		args = append(args, reciterID)
	} else {
		// Default to first available or marked as default if we had that flag
		query += " ORDER BY reciter_id ASC"
	}
	
	query += " LIMIT 1"

	var audio domain.AudioMetadata
	err := r.db.QueryRow(query, args...).Scan(
		&audio.ID,
		&audio.EntityType,
		&audio.EntityID,
		&audio.ReciterID,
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

func (r *audioRepository) HasAudioForEntities(entityType string, entityIDs []string) (map[string]bool, error) {
	result := make(map[string]bool, len(entityIDs))
	if len(entityIDs) == 0 {
		return result, nil
	}

	// Build parameterized placeholders: $2, $3, ... $N
	placeholders := make([]string, len(entityIDs))
	args := make([]interface{}, len(entityIDs)+1)
	args[0] = entityType
	for i, id := range entityIDs {
		placeholders[i] = fmt.Sprintf("$%d", i+2)
		args[i+1] = id
	}

	query := fmt.Sprintf(
		`SELECT DISTINCT entity_id FROM audio_metadata WHERE entity_type = $1 AND entity_id IN (%s)`,
		strings.Join(placeholders, ","),
	)

	rows, err := r.db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		result[id] = true
	}
	return result, rows.Err()
}

func (r *audioRepository) GetReciters() ([]domain.Reciter, error) {
	query := `
		SELECT id, name, slug, style, avatar_url, audio_url_template, audio_offset_ms, audio_offset_ms_s1, audio_offset_ms_sn, is_active, created_at
		FROM reciters
		WHERE is_active = true
		ORDER BY id ASC
	`
	rows, err := r.db.Query(query)
	if err != nil {
		log.Printf("[ERROR] GetReciters Query failed: %v", err)
		return nil, err
	}
	defer rows.Close()

	var reciters []domain.Reciter
	for rows.Next() {
		var rec domain.Reciter
		if err := rows.Scan(
			&rec.ID, &rec.Name, &rec.Slug, &rec.Style, &rec.AvatarURL, &rec.AudioURLTemplate,
			&rec.AudioOffsetMS, &rec.AudioOffsetMSS1, &rec.AudioOffsetMSSN,
			&rec.IsActive, &rec.CreatedAt,
		); err != nil {
			log.Printf("[ERROR] GetReciters Scan failed: %v", err)
			return nil, err
		}
		reciters = append(reciters, rec)
	}
	return reciters, nil
}

func (r *audioRepository) Create(audio *domain.AudioMetadata) error {
	query := `
		INSERT INTO audio_metadata (entity_type, entity_id, reciter_id, reciter_name, file_url, file_size, duration, format)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		RETURNING id, created_at
	`
	return r.db.QueryRow(
		query,
		audio.EntityType,
		audio.EntityID,
		audio.ReciterID,
		audio.ReciterName,
		audio.FileURL,
		audio.FileSize,
		audio.Duration,
		audio.Format,
	).Scan(&audio.ID, &audio.CreatedAt)
}

