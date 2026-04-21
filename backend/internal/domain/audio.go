package domain

import "time"

type AudioMetadata struct {
	ID          int       `json:"id" db:"id"`
	EntityType  string    `json:"entity_type" db:"entity_type"` // 'ayah', 'surah', 'azkar_item'
	EntityID    string    `json:"entity_id" db:"entity_id"`
	ReciterName string    `json:"reciter_name" db:"reciter_name"`
	FileURL     string    `json:"file_url" db:"file_url"`
	FileSize    int       `json:"file_size" db:"file_size"`
	Duration    int       `json:"duration" db:"duration"`
	Format      string    `json:"format" db:"format"`
	CreatedAt   time.Time `json:"created_at" db:"created_at"`
}

type AudioRepository interface {
	GetByEntity(entityType string, entityID string) (*AudioMetadata, error)
	Create(audio *AudioMetadata) error
}

type AudioUsecase interface {
	GetAudioForEntity(entityType string, entityID string) (*AudioMetadata, error)
}
