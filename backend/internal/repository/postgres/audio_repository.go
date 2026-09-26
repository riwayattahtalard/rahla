package postgres

import (
	"database/sql"
	"fmt"
	"strings"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type audioRepository struct {
	db *sqlx.DB
}

func NewAudioRepository(db *sqlx.DB) domain.AudioRepository {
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

func (r *audioRepository) ListAll() ([]domain.AudioMetadata, error) {
	rows, err := r.db.Query(`
		SELECT id, entity_type, entity_id, reciter_id, reciter_name, file_url, file_size, duration, format, created_at
		FROM audio_metadata
		ORDER BY created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []domain.AudioMetadata
	for rows.Next() {
		var m domain.AudioMetadata
		if err := rows.Scan(&m.ID, &m.EntityType, &m.EntityID, &m.ReciterID, &m.ReciterName, &m.FileURL, &m.FileSize, &m.Duration, &m.Format, &m.CreatedAt); err != nil {
			return nil, err
		}
		list = append(list, m)
	}
	return list, rows.Err()
}

func (r *audioRepository) Delete(id int) error {
	_, err := r.db.Exec(`DELETE FROM audio_metadata WHERE id = $1`, id)
	return err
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

// Reciter management

func (r *audioRepository) GetReciters() ([]domain.Reciter, error) {
	query := `
		SELECT id, name, slug, style, avatar_url, audio_url_template, audio_offset_ms, audio_offset_ms_s1, audio_offset_ms_sn, is_active, created_at
		FROM reciters
		ORDER BY id ASC
	`
	rows, err := r.db.Query(query)
	if err != nil {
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
			return nil, err
		}
		reciters = append(reciters, rec)
	}
	return reciters, rows.Err()
}

func (r *audioRepository) CreateReciter(rec *domain.Reciter) error {
	return r.db.QueryRow(`
		INSERT INTO reciters (name, slug, style, avatar_url, audio_url_template, audio_offset_ms, audio_offset_ms_s1, audio_offset_ms_sn, is_active)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id, created_at
	`, rec.Name, rec.Slug, rec.Style, rec.AvatarURL, rec.AudioURLTemplate, rec.AudioOffsetMS, rec.AudioOffsetMSS1, rec.AudioOffsetMSSN, rec.IsActive).Scan(&rec.ID, &rec.CreatedAt)
}

func (r *audioRepository) UpdateReciter(rec *domain.Reciter) error {
	_, err := r.db.Exec(`
		UPDATE reciters 
		SET name = $1, slug = $2, style = $3, avatar_url = $4, audio_url_template = $5, 
		    audio_offset_ms = $6, audio_offset_ms_s1 = $7, audio_offset_ms_sn = $8, is_active = $9
		WHERE id = $10
	`, rec.Name, rec.Slug, rec.Style, rec.AvatarURL, rec.AudioURLTemplate, rec.AudioOffsetMS, rec.AudioOffsetMSS1, rec.AudioOffsetMSSN, rec.IsActive, rec.ID)
	return err
}

func (r *audioRepository) DeleteReciter(id int) error {
	_, err := r.db.Exec(`DELETE FROM reciters WHERE id = $1`, id)
	return err
}
