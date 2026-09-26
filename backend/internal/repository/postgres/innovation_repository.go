package postgres

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type innovationRepository struct {
	db *sqlx.DB
}

func NewInnovationRepository(db *sqlx.DB) domain.InnovationRepository {
	return &innovationRepository{db: db}
}

func (r *innovationRepository) GetGardenState(userID string) (*domain.GardenState, error) {
	state := &domain.GardenState{UserID: userID}
	var unlockedJSON []byte

	query := `SELECT water_level, sunlight_level, growth_stage, last_tended, oasis_score, unlocked_items 
	          FROM garden_state WHERE user_id = $1`

	err := r.db.QueryRow(query, userID).Scan(
		&state.WaterLevel, &state.SunlightLevel, &state.GrowthStage,
		&state.LastTended, &state.OasisScore, &unlockedJSON,
	)

	if err == sql.ErrNoRows {
		// Initialize new garden
		state.WaterLevel = 50.0
		state.SunlightLevel = 50.0
		state.GrowthStage = 0
		state.LastTended = time.Now()
		state.UnlockedItems = []string{"seed"}

		initQuery := `INSERT INTO garden_state (user_id, water_level, sunlight_level, growth_stage, last_tended, oasis_score, unlocked_items)
		              VALUES ($1, $2, $3, $4, $5, $6, $7)`
		items, err := json.Marshal(state.UnlockedItems)
		if err != nil {
			return nil, err
		}
		_, err = r.db.Exec(initQuery, userID, state.WaterLevel, state.SunlightLevel, state.GrowthStage, state.LastTended, 0, items)
		return state, err
	}

	if err != nil {
		return nil, err
	}
	if len(unlockedJSON) > 0 {
		if err := json.Unmarshal(unlockedJSON, &state.UnlockedItems); err != nil {
			return nil, fmt.Errorf("garden unlocked_items: %w", err)
		}
	}
	return state, nil
}

func (r *innovationRepository) UpdateGardenState(state *domain.GardenState) error {
	items, err := json.Marshal(state.UnlockedItems)
	if err != nil {
		return err
	}
	query := `UPDATE garden_state SET water_level = $1, sunlight_level = $2, growth_stage = $3, 
	          last_tended = $4, oasis_score = $5, unlocked_items = $6 WHERE user_id = $7`
	_, err = r.db.Exec(query, state.WaterLevel, state.SunlightLevel, state.GrowthStage,
		state.LastTended, state.OasisScore, items, state.UserID)
	return err
}

func (r *innovationRepository) GetGuidance(mood string) ([]domain.GuidanceItem, error) {
	// LOCAL GUIDANCE ENGINE (Open Source & Independent)
	// In a real prod app, this would query a local vector DB or a curated JSON mapping.
	// We'll use a robust curated mapping for independence.

	mapping := map[string][]domain.GuidanceItem{
		"stressed": {
			{Type: "ayah", Content: "Verily, in the remembrance of Allah do hearts find rest.", Ref: "Quran 13:28"},
			{Type: "dua", Content: "O Allah, I seek refuge in You from anxiety and sorrow.", Ref: "Hisn al-Muslim"},
		},
		"sad": {
			{Type: "ayah", Content: "So truly where there is hardship there is also ease.", Ref: "Quran 94:5"},
			{Type: "insight", Content: "Patience is not just waiting; it is the beauty of trust in Allah's timing.", Ref: "Spiritual Insight"},
		},
		"anxious": {
			{Type: "ayah", Content: "And whoever relies upon Allah - then He is sufficient for him.", Ref: "Quran 65:3"},
			{Type: "dua", Content: "Allah is sufficient for me; there is no deity except Him. In Him I have put my trust.", Ref: "Quran 9:129"},
		},
		"grateful": {
			{Type: "ayah", Content: "If you are grateful, I will surely increase you [in favor].", Ref: "Quran 14:7"},
			{Type: "insight", Content: "Gratitude is the shortcut to abundance and peace.", Ref: "Spiritual Insight"},
		},
		"lost": {
			{Type: "ayah", Content: "And He found you lost and guided [you].", Ref: "Quran 93:7"},
			{Type: "dua", Content: "O Allah, I ask You for guidance, piety, chastity, and self-sufficiency.", Ref: "Hisn al-Muslim"},
		},
		"joy": {
			{Type: "ayah", Content: "Say, 'In the bounty of Allah and in His mercy - in that let them rejoice.'", Ref: "Quran 10:58"},
		},
	}

	if items, ok := mapping[mood]; ok {
		return items, nil
	}

	return []domain.GuidanceItem{
		{Type: "ayah", Content: "Read in the name of your Lord who created.", Ref: "Quran 96:1"},
	}, nil
}

func (r *innovationRepository) LogPulse(userID, country string) error {
	query := `INSERT INTO active_pulses (user_id, country, timestamp) VALUES ($1, $2, $3)
	          ON CONFLICT (user_id) DO UPDATE SET timestamp = EXCLUDED.timestamp`
	_, err := r.db.Exec(query, userID, country, time.Now())
	return err
}

func (r *innovationRepository) GetActivePulses() ([]domain.PulsePoint, error) {
	// Get pulses from the last 15 minutes
	query := `SELECT country, timestamp FROM active_pulses WHERE timestamp > CURRENT_TIMESTAMP - INTERVAL '15 minutes'`
	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var pulses []domain.PulsePoint
	for rows.Next() {
		var p domain.PulsePoint
		if err := rows.Scan(&p.Country, &p.Timestamp); err != nil {
			return nil, err
		}
		// Randomize Lat/Lng based on country for the map (Privacy preserving)
		pulses = append(pulses, p)
	}
	return pulses, rows.Err()
}
