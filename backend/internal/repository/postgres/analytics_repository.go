package postgres

import (
	"database/sql"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type analyticsRepository struct {
	db *sqlx.DB
}

func NewAnalyticsRepository(db *sqlx.DB) domain.AnalyticsRepository {
	return &analyticsRepository{db: db}
}

// The month filter is written as a range so the created_at index can be used.
const inMonth = `created_at >= to_date($2, 'YYYY-MM') AND created_at < to_date($2, 'YYYY-MM') + INTERVAL '1 month'`

func (r *analyticsRepository) LogActivity(activity *domain.UserActivity) error {
	query := `
		INSERT INTO user_activity_logs (user_id, event_type, entity_type, entity_id, metadata, created_at)
		VALUES ($1, $2, $3, $4, $5, COALESCE($6, now()))
	`
	var at *time.Time
	if !activity.CreatedAt.IsZero() {
		at = &activity.CreatedAt
	}
	_, err := r.db.Exec(query, activity.UserID, activity.EventType, activity.EntityType, activity.EntityID, activity.Metadata, at)
	return err
}

func (r *analyticsRepository) GetGlobalStats() (*domain.AnalyticsStats, error) {
	stats := &domain.AnalyticsStats{
		MostPopularAzkar:  []domain.PopularItem{},
		PeakActivityHours: []domain.ActivityHour{},
	}
	if err := r.db.Get(&stats.TotalUsers, `SELECT COUNT(*) FROM users`); err != nil {
		return nil, err
	}
	if err := r.db.Get(&stats.ActiveToday, `SELECT COUNT(DISTINCT user_id) FROM user_activity_logs WHERE created_at >= CURRENT_DATE`); err != nil {
		return nil, err
	}
	if err := r.db.Select(&stats.MostPopularAzkar, `
		SELECT COALESCE(entity_id, '') AS name, COUNT(*) AS count
		FROM user_activity_logs WHERE event_type = 'complete_azkar'
		GROUP BY entity_id ORDER BY count DESC LIMIT 5`); err != nil {
		return nil, err
	}
	if err := r.db.Select(&stats.PeakActivityHours, `
		SELECT EXTRACT(HOUR FROM created_at)::int AS hour, COUNT(*) AS count
		FROM user_activity_logs GROUP BY hour ORDER BY hour`); err != nil {
		return nil, err
	}
	return stats, nil
}

// GetUserJourney is read-only: badges are awarded when activity is recorded
// (AwardNewBadges), never when somebody looks at a journey.
func (r *analyticsRepository) GetUserJourney(userID string) (*domain.SpiritualJourney, error) {
	journey := &domain.SpiritualJourney{
		ActivityHeatmap: []domain.DailyCount{},
		ReadingStats:    []domain.ReadingStat{},
		Badges:          []domain.AwardedBadge{},
	}

	if err := r.db.Select(&journey.ActivityHeatmap, `
		SELECT TO_CHAR(created_at, 'YYYY-MM-DD') AS date, COUNT(*) AS count
		FROM user_activity_logs
		WHERE user_id = $1 AND created_at > CURRENT_DATE - INTERVAL '90 days'
		GROUP BY date ORDER BY date`, userID); err != nil {
		return nil, err
	}

	dates, err := r.activeDates(userID)
	if err != nil {
		return nil, err
	}
	journey.CurrentStreak, journey.LongestStreak = calculateStreaks(dates)

	totalAzkar, err := r.countEvents(userID, "complete_azkar", false)
	if err != nil {
		return nil, err
	}
	readSurahs, err := r.count(`SELECT COUNT(DISTINCT entity_id) FROM user_activity_logs
		WHERE user_id = $1 AND event_type = 'view_content' AND entity_type = 'surah'`, userID)
	if err != nil {
		return nil, err
	}
	journey.ReadingStats = append(journey.ReadingStats,
		domain.ReadingStat{Category: "Azkar", Value: totalAzkar},
		domain.ReadingStat{Category: "Ayahs", Value: readSurahs},
	)
	journey.CompletionPct = float64(readSurahs) / domain.TotalSurahs * 100.0 // surahs opened (it used to divide by the 6236 ayahs, capping at 1.8%)

	if err := r.db.Get(&journey.IsPublic, `SELECT journey_public FROM users WHERE id = $1`, userID); err != nil {
		return nil, err
	}
	if err := r.db.Select(&journey.Badges, `
		SELECT b.id, b.name, b.description, b.icon, ub.awarded_at
		FROM user_badges ub JOIN badges b ON ub.badge_id = b.id
		WHERE ub.user_id = $1 ORDER BY ub.awarded_at DESC`, userID); err != nil {
		return nil, err
	}

	audioCompletions, err := r.countEvents(userID, "complete_audio", true)
	if err != nil {
		return nil, err
	}
	journey.Predictions = predictMilestones(journey, totalAzkar, audioCompletions)

	if journey.SpiritualRhythm, err = r.getSpiritualRhythm(userID); err != nil {
		return nil, err
	}
	if journey.GrowthMindset, err = r.getGrowthMindset(userID); err != nil {
		return nil, err
	}
	journey.SpiritualResilience = calculateResilience(dates)
	if journey.TadabburDepth, err = r.calculateTadabburDepth(userID); err != nil {
		return nil, err
	}
	return journey, nil
}

// activeDates lists the days the user was active, most recent first.
func (r *analyticsRepository) activeDates(userID string) ([]string, error) {
	var dates []string
	err := r.db.Select(&dates, `
		SELECT DISTINCT TO_CHAR(created_at, 'YYYY-MM-DD') AS date
		FROM user_activity_logs WHERE user_id = $1 ORDER BY date DESC`, userID)
	return dates, err
}

func (r *analyticsRepository) count(query string, args ...interface{}) (int, error) {
	var n int
	err := r.db.Get(&n, query, args...)
	return n, err
}

// countEvents counts a user's events of one type; distinct counts each entity once.
func (r *analyticsRepository) countEvents(userID, eventType string, distinct bool) (int, error) {
	expr := "COUNT(*)"
	if distinct {
		expr = "COUNT(DISTINCT entity_id)"
	}
	return r.count(`SELECT `+expr+` FROM user_activity_logs WHERE user_id = $1 AND event_type = $2`, userID, eventType)
}

// Prayer-time windows (server hours) used by the spiritual rhythm chart.
var rhythmWindows = []struct {
	Name   string
	H1, H2 int
}{
	{"Fajr", 3, 6},
	{"Sunrise", 7, 10},
	{"Dhuhr", 12, 14},
	{"Asr", 15, 17},
	{"Maghrib", 18, 19},
	{"Isha", 20, 23},
}

func (r *analyticsRepository) getSpiritualRhythm(userID string) ([]domain.RhythmPoint, error) {
	var perHour []domain.ActivityHour
	if err := r.db.Select(&perHour, `
		SELECT EXTRACT(HOUR FROM created_at)::int AS hour, COUNT(*) AS count
		FROM user_activity_logs WHERE user_id = $1 GROUP BY hour`, userID); err != nil {
		return nil, err
	}
	res := make([]domain.RhythmPoint, 0, len(rhythmWindows))
	for _, w := range rhythmWindows {
		p := domain.RhythmPoint{Window: w.Name}
		for _, h := range perHour {
			if h.Hour >= w.H1 && h.Hour <= w.H2 {
				p.Count += h.Count
			}
		}
		res = append(res, p)
	}
	return res, nil
}

// Themes of the growth chart, in display order.
var growthThemes = []struct {
	Theme  string
	Surahs []int
}{
	{"Faith & Belief", []int{1, 112, 113, 114}},
	{"Wisdom & Stories", []int{12, 18, 20, 28}},
	{"Mercy & Peace", []int{55, 19, 21}},
	{"Action & Law", []int{2, 3, 4, 5}},
	{"Heart & Soul", []int{36, 67, 78}},
}

func (r *analyticsRepository) getGrowthMindset(userID string) ([]domain.ThematicPoint, error) {
	// entity_id is text: compare against the surah numbers as strings
	// (comparing to integers made Postgres reject the query, so this chart was always empty).
	var perSurah []struct {
		Surah string `db:"surah"`
		Count int    `db:"count"`
	}
	if err := r.db.Select(&perSurah, `
		SELECT entity_id AS surah, COUNT(*) AS count FROM user_activity_logs
		WHERE user_id = $1 AND event_type = 'view_content' AND entity_type = 'surah'
		GROUP BY entity_id`, userID); err != nil {
		return nil, err
	}
	views := make(map[string]int, len(perSurah))
	for _, s := range perSurah {
		views[s.Surah] = s.Count
	}
	res := make([]domain.ThematicPoint, 0, len(growthThemes))
	for _, t := range growthThemes {
		p := domain.ThematicPoint{Theme: t.Theme}
		for _, n := range t.Surahs {
			p.Value += views[strconv.Itoa(n)]
		}
		res = append(res, p)
	}
	return res, nil
}

// calculateResilience scores 0–100 how quickly the user comes back after a break
// (dates most recent first). One missed day costs 7 points on average.
func calculateResilience(dates []string) float64 {
	totalGap, gaps := 0, 0
	for i := 0; i+1 < len(dates); i++ {
		if gap := daysBetween(dates[i+1], dates[i]); gap > 1 {
			totalGap += gap - 1
			gaps++
		}
	}
	if gaps == 0 {
		return 100.0
	}
	score := 100.0 - float64(totalGap)/float64(gaps)*7.0
	if score < 0 {
		return 0
	}
	return score
}

// calculateTadabburDepth: average listening time per played item, 120s or more = 100%.
func (r *analyticsRepository) calculateTadabburDepth(userID string) (float64, error) {
	var agg struct {
		Seconds float64 `db:"seconds"`
		Items   int     `db:"items"`
	}
	// duration may be sent as a decimal: cast through numeric, and ignore non-numeric values.
	if err := r.db.Get(&agg, `
		SELECT COALESCE(SUM(CASE WHEN metadata->>'duration' ~ '^[0-9]+(\.[0-9]+)?$'
		                         THEN (metadata->>'duration')::numeric END), 0)::float8 AS seconds,
		       COUNT(*) AS items
		FROM user_activity_logs WHERE user_id = $1 AND event_type = 'play_audio'`, userID); err != nil {
		return 0, err
	}
	if agg.Items == 0 {
		return 0, nil
	}
	depth := agg.Seconds / float64(agg.Items) / 120.0 * 100.0
	if depth > 100 {
		depth = 100
	}
	return depth, nil
}

// badgeRule awards a badge once a counter reaches its target.
type badgeRule struct {
	ID, Name, Unit, Icon string
	Target               int
	value                func(streak, azkar, audio int) int
}

var badgeRules = []badgeRule{
	{"streak_7", "Faithful Starter", "days", "calendar", 7, func(s, _, _ int) int { return s }},
	{"streak_30", "Spiritual Warrior", "days", "trophy", 30, func(s, _, _ int) int { return s }},
	{"dhikr_100", "Dhikr Master", "sets", "heart", 100, func(_, z, _ int) int { return z }},
	{"audio_1", "First Listening", "surah", "headset", 1, func(_, _, a int) int { return a }},
	{"audio_10", "Audio Devotee", "surahs", "musical-notes", 10, func(_, _, a int) int { return a }},
}

// AwardNewBadges runs after every recorded event and returns the badges earned just now.
func (r *analyticsRepository) AwardNewBadges(userID string) ([]string, error) {
	dates, err := r.activeDates(userID)
	if err != nil {
		return nil, fmt.Errorf("award badges: %w", err)
	}
	streak, _ := calculateStreaks(dates)
	azkar, err := r.countEvents(userID, "complete_azkar", false)
	if err != nil {
		return nil, fmt.Errorf("award badges: %w", err)
	}
	audio, err := r.countEvents(userID, "complete_audio", true)
	if err != nil {
		return nil, fmt.Errorf("award badges: %w", err)
	}

	var earned []string
	for _, rule := range badgeRules {
		if rule.value(streak, azkar, audio) < rule.Target {
			continue
		}
		res, err := r.db.Exec(`INSERT INTO user_badges (user_id, badge_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, userID, rule.ID)
		if err != nil {
			return earned, fmt.Errorf("award badge %s: %w", rule.ID, err)
		}
		if n, err := res.RowsAffected(); err == nil && n > 0 {
			earned = append(earned, rule.ID)
		}
	}
	return earned, nil
}

// predictMilestones lists the badges not earned yet with the progress towards them.
func predictMilestones(journey *domain.SpiritualJourney, azkar, audio int) []domain.MilestonePrediction {
	owned := make(map[string]bool, len(journey.Badges))
	for _, b := range journey.Badges {
		owned[b.ID] = true
	}
	var res []domain.MilestonePrediction
	for _, rule := range badgeRules {
		value := rule.value(journey.CurrentStreak, azkar, audio)
		if owned[rule.ID] || value >= rule.Target {
			continue
		}
		res = append(res, domain.MilestonePrediction{
			Name:        rule.Name,
			Remaining:   fmt.Sprintf("%d %s left", rule.Target-value, rule.Unit),
			ProgressPct: float64(value) / float64(rule.Target) * 100,
			Icon:        rule.Icon,
		})
	}
	return res
}

func (r *analyticsRepository) IsJourneyPublic(userID string) (bool, error) {
	var public bool
	// Unknown or malformed ids read as "not public" so the endpoint never reveals which users exist.
	err := r.db.QueryRow("SELECT journey_public FROM users WHERE id::text = $1", userID).Scan(&public)
	if err == sql.ErrNoRows {
		return false, nil
	}
	return public, err
}

func (r *analyticsRepository) UpdatePrivacy(userID string, public bool) error {
	_, err := r.db.Exec("UPDATE users SET journey_public = $1 WHERE id = $2", public, userID)
	return err
}

// daysBetween returns the number of days from a to b (YYYY-MM-DD); malformed dates count as 0.
func daysBetween(a, b string) int {
	ta, errA := time.Parse("2006-01-02", a)
	tb, errB := time.Parse("2006-01-02", b)
	if errA != nil || errB != nil {
		return 0
	}
	return int(tb.Sub(ta).Hours() / 24)
}

// calculateStreaks takes the active days most recent first. The current streak
// only counts if the user was active today or yesterday.
func calculateStreaks(dates []string) (current, longest int) {
	if len(dates) == 0 {
		return 0, 0
	}
	run := 1
	longest = 1
	for i := 0; i+1 < len(dates); i++ {
		if daysBetween(dates[i+1], dates[i]) == 1 {
			run++
		} else {
			run = 1
		}
		if run > longest {
			longest = run
		}
	}

	today := time.Now().Format("2006-01-02")
	yesterday := time.Now().AddDate(0, 0, -1).Format("2006-01-02")
	if dates[0] == today || dates[0] == yesterday {
		current = 1
		for i := 0; i+1 < len(dates) && daysBetween(dates[i+1], dates[i]) == 1; i++ {
			current++
		}
	}
	return current, longest
}

func (r *analyticsRepository) GetMonthlyRecap(userID, month string) (*domain.MonthlyRecap, error) {
	recap := &domain.MonthlyRecap{
		Month:          month,
		BadgesEarned:   []domain.AwardedBadge{},
		ActivityTrends: []domain.DailyCount{},
	}
	var totals struct {
		Days  int `db:"days"`
		Ayahs int `db:"ayahs"`
		Azkar int `db:"azkar"`
		Audio int `db:"audio"`
	}
	if err := r.db.Get(&totals, `
		SELECT COUNT(DISTINCT created_at::date) AS days,
		       COUNT(DISTINCT entity_id) FILTER (WHERE event_type = 'view_content' AND entity_type = 'surah') AS ayahs,
		       COUNT(*) FILTER (WHERE event_type = 'complete_azkar') AS azkar,
		       COUNT(DISTINCT entity_id) FILTER (WHERE event_type = 'complete_audio') AS audio
		FROM user_activity_logs WHERE user_id = $1 AND `+inMonth, userID, month); err != nil {
		return nil, err
	}
	recap.TotalDays, recap.TotalAyahs, recap.TotalAzkar, recap.TotalAudio = totals.Days, totals.Ayahs, totals.Azkar, totals.Audio

	if err := r.db.Select(&recap.BadgesEarned, `
		SELECT b.id, b.name, b.description, b.icon, ub.awarded_at
		FROM user_badges ub JOIN badges b ON ub.badge_id = b.id
		WHERE ub.user_id = $1 AND `+strings.ReplaceAll(inMonth, "created_at", "ub.awarded_at")+`
		ORDER BY ub.awarded_at`, userID, month); err != nil {
		return nil, err
	}
	if err := r.db.Select(&recap.ActivityTrends, `
		SELECT TO_CHAR(created_at, 'YYYY-MM-DD') AS date, COUNT(*) AS count
		FROM user_activity_logs WHERE user_id = $1 AND `+inMonth+`
		GROUP BY date ORDER BY date`, userID, month); err != nil {
		return nil, err
	}
	return recap, nil
}

func (r *analyticsRepository) GetActivityCount(userID, eventType string, since time.Time) (int, error) {
	return r.count(`SELECT `+domain.ActivityAmountSQL+` FROM user_activity_logs WHERE user_id = $1 AND event_type = $2 AND created_at >= $3`, userID, eventType, since)
}

func (r *analyticsRepository) GetAudioStats(userID string) (*domain.AudioStats, error) {
	stats := &domain.AudioStats{
		TopReciters: []domain.ReciterStat{},
		TopSurahs:   []domain.SurahStat{},
	}
	if err := r.db.Select(&stats.TopReciters, `
		SELECT metadata->>'reciter' AS name, COUNT(*) AS count
		FROM user_activity_logs
		WHERE user_id = $1 AND event_type = 'play_audio' AND metadata->>'reciter' IS NOT NULL
		GROUP BY name ORDER BY count DESC LIMIT 5`, userID); err != nil {
		return nil, err
	}
	if err := r.db.Select(&stats.TopSurahs, `
		SELECT metadata->>'title' AS name, COUNT(*) AS count
		FROM user_activity_logs
		WHERE user_id = $1 AND event_type = 'play_audio' AND metadata->>'title' IS NOT NULL
		GROUP BY name ORDER BY count DESC LIMIT 5`, userID); err != nil {
		return nil, err
	}
	// Estimate: plays are not timed yet, count 5 minutes each.
	plays, err := r.countEvents(userID, "play_audio", false)
	if err != nil {
		return nil, err
	}
	stats.TotalListeningTime = plays * 5
	return stats, nil
}
