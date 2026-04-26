package domain

import "time"

type Reciter struct {
	ID               int       `json:"id" db:"id"`
	Name             string    `json:"name" db:"name"`
	Slug             string    `json:"slug" db:"slug"`
	Style            string    `json:"style" db:"style"`
	AvatarURL        string    `json:"avatar_url" db:"avatar_url"`
	AudioURLTemplate string    `json:"audio_url_template" db:"audio_url_template"`
	AudioOffsetMS    int       `json:"audio_offset_ms" db:"audio_offset_ms"`
	AudioOffsetMSS1  int       `json:"audio_offset_ms_s1" db:"audio_offset_ms_s1"`
	AudioOffsetMSSN  int       `json:"audio_offset_ms_sn" db:"audio_offset_ms_sn"`
	IsActive         bool      `json:"is_active" db:"is_active"`
	CreatedAt        time.Time `json:"created_at" db:"created_at"`
}

type AudioMetadata struct {
	ID          int       `json:"id" db:"id"`
	EntityType  string    `json:"entity_type" db:"entity_type"` // 'ayah', 'surah', 'azkar_item'
	EntityID    string    `json:"entity_id" db:"entity_id"`
	ReciterID   *int      `json:"reciter_id" db:"reciter_id"`
	ReciterName string    `json:"reciter_name" db:"reciter_name"`
	FileURL     string    `json:"file_url" db:"file_url"`
	FileSize    int       `json:"file_size" db:"file_size"`
	Duration    int       `json:"duration" db:"duration"`
	Format      string    `json:"format" db:"format"`
	CreatedAt   time.Time `json:"created_at" db:"created_at"`
}

type AudioRepository interface {
	GetByEntity(entityType string, entityID string, reciterID int) (*AudioMetadata, error)
	// HasAudioForEntities returns a map of entityID -> bool for a batch of IDs.
	// Replaces N individual GetByEntity calls.
	HasAudioForEntities(entityType string, entityIDs []string) (map[string]bool, error)
	Create(audio *AudioMetadata) error
	GetReciters() ([]Reciter, error)
}

type AudioUsecase interface {
	GetAudioForEntity(entityType string, entityID string, reciterID int) (*AudioMetadata, error)
	GetReciters() ([]Reciter, error)
}

