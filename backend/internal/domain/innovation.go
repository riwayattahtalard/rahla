package domain

import (
	"time"
)

// --- SPIRITUAL GARDEN ---

type GardenState struct {
	UserID        string    `json:"user_id" db:"user_id"`
	WaterLevel    float64   `json:"water_level" db:"water_level"` // Decreases daily, increased by Quran reading
	SunlightLevel float64   `json:"sunlight_level" db:"sunlight_level"` // Increased by Dhikr
	GrowthStage   int       `json:"growth_stage" db:"growth_stage"` // 0: Seed, 1: Sprout, 2: Plant, 3: Flower, 4: Oasis
	LastTended    time.Time `json:"last_tended" db:"last_tended"`
	OasisScore    int       `json:"oasis_score" db:"oasis_score"`
	UnlockedItems []string  `json:"unlocked_items"` // e.g. ["fountain", "bench", "palm_tree"]
}

type InnovationRepository interface {
	GetGardenState(userID string) (*GardenState, error)
	UpdateGardenState(state *GardenState) error
	
	// AI Compass
	GetGuidance(emotion string) ([]GuidanceItem, error)
	
	// Silent Solidarity
	LogPulse(userID, country string) error
	GetActivePulses() ([]PulsePoint, error)
}

// --- AI COMPASS ---

type GuidanceItem struct {
	Type     string `json:"type"` // "ayah", "dua", "insight"
	Content  string `json:"content"`
	Ref      string `json:"ref"`
	AudioURL string `json:"audio_url,omitempty"`
}

// --- SILENT SOLIDARITY ---

type PulsePoint struct {
	Country   string    `json:"country"`
	Lat       float64   `json:"lat"`
	Lng       float64   `json:"lng"`
	Timestamp time.Time `json:"timestamp"`
}

type InnovationUsecase interface {
	GetGarden(userID string) (*GardenState, error)
	TendGarden(userID, activityType string) (*GardenState, error)
	GetCompassGuidance(userID, mood string) ([]GuidanceItem, error)
	BroadcastPulse(userID string) error
	GetLivePulses() ([]PulsePoint, error)
}
