package postgres

import (
	"fmt"
	"time"

	"github.com/jmoiron/sqlx"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type analyticsRepository struct {
	db *sqlx.DB
}

func NewAnalyticsRepository(db *sqlx.DB) domain.AnalyticsRepository {
	return &analyticsRepository{db: db}
}

func (r *analyticsRepository) LogActivity(activity *domain.UserActivity) error {
	query := `
		INSERT INTO user_activity_logs (user_id, event_type, entity_type, entity_id, metadata)
		VALUES ($1, $2, $3, $4, $5)
	`
	_, err := r.db.Exec(query, activity.UserID, activity.EventType, activity.EntityType, activity.EntityID, activity.Metadata)
	return err
}

func (r *analyticsRepository) GetGlobalStats() (*domain.AnalyticsStats, error) {
	stats := &domain.AnalyticsStats{}
	err := r.db.QueryRow("SELECT COUNT(*) FROM users").Scan(&stats.TotalUsers)
	if err != nil { return nil, err }
	err = r.db.QueryRow("SELECT COUNT(DISTINCT user_id) FROM user_activity_logs WHERE created_at >= CURRENT_DATE").Scan(&stats.ActiveToday)
	if err != nil { return nil, err }
	rows, err := r.db.Query(`SELECT entity_id, COUNT(*) as count FROM user_activity_logs WHERE event_type = 'complete_azkar' GROUP BY entity_id ORDER BY count DESC LIMIT 5`)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var item domain.PopularItem
			if err := rows.Scan(&item.Name, &item.Count); err == nil { stats.MostPopularAzkar = append(stats.MostPopularAzkar, item) }
		}
	}
	rows, err = r.db.Query(`SELECT EXTRACT(HOUR FROM created_at) as hour, COUNT(*) as count FROM user_activity_logs GROUP BY hour ORDER BY hour ASC`)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var h domain.ActivityHour
			if err := rows.Scan(&h.Hour, &h.Count); err == nil { stats.PeakActivityHours = append(stats.PeakActivityHours, h) }
		}
	}
	return stats, nil
}

func (r *analyticsRepository) GetUserJourney(userID string) (*domain.SpiritualJourney, error) {
	journey := &domain.SpiritualJourney{
		ActivityHeatmap: []domain.DailyCount{},
		ReadingStats:    []domain.ReadingStat{},
	}

	rows, err := r.db.Query(`SELECT TO_CHAR(created_at, 'YYYY-MM-DD') as date, COUNT(*) FROM user_activity_logs WHERE user_id = $1 AND created_at > CURRENT_DATE - INTERVAL '90 days' GROUP BY date ORDER BY date ASC`, userID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var dc domain.DailyCount
			if err := rows.Scan(&dc.Date, &dc.Count); err == nil { journey.ActivityHeatmap = append(journey.ActivityHeatmap, dc) }
		}
	}

	var dates []string
	rows, err = r.db.Query(`SELECT DISTINCT TO_CHAR(created_at, 'YYYY-MM-DD') as date FROM user_activity_logs WHERE user_id = $1 ORDER BY date DESC`, userID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var d string
			if err := rows.Scan(&d); err == nil { dates = append(dates, d) }
		}
		journey.CurrentStreak, journey.LongestStreak = calculateStreaks(dates)
	}

	var totalAzkar int
	r.db.QueryRow("SELECT COUNT(*) FROM user_activity_logs WHERE user_id = $1 AND event_type = 'complete_azkar'", userID).Scan(&totalAzkar)
	journey.ReadingStats = append(journey.ReadingStats, domain.ReadingStat{Category: "Azkar", Value: totalAzkar})

	var totalAyahs int
	r.db.QueryRow("SELECT COUNT(DISTINCT entity_id) FROM user_activity_logs WHERE user_id = $1 AND event_type = 'view_content' AND entity_type = 'surah'", userID).Scan(&totalAyahs)
	journey.ReadingStats = append(journey.ReadingStats, domain.ReadingStat{Category: "Ayahs", Value: totalAyahs})

	journey.CompletionPct = (float64(totalAyahs) / 6236.0) * 100.0
	r.db.QueryRow("SELECT journey_public FROM users WHERE id = $1", userID).Scan(&journey.IsPublic)

	r.awardBadges(userID, journey)
	r.predictMilestones(userID, journey)

	// New Premium Insights
	journey.SpiritualRhythm = r.getSpiritualRhythm(userID)
	journey.GrowthMindset = r.getGrowthMindset(userID)
	journey.SpiritualResilience = r.calculateResilience(dates)
	journey.TadabburDepth = r.calculateTadabburDepth(userID)

	return journey, nil
}

func (r *analyticsRepository) getSpiritualRhythm(userID string) []domain.RhythmPoint {
	windows := []struct {
		Name string
		H1, H2 int
	}{
		{"Fajr", 3, 6},
		{"Sunrise", 7, 10},
		{"Dhuhr", 12, 14},
		{"Asr", 15, 17},
		{"Maghrib", 18, 19},
		{"Isha", 20, 23},
	}

	res := []domain.RhythmPoint{}
	for _, w := range windows {
		var count int
		r.db.QueryRow(`
			SELECT COUNT(*) FROM user_activity_logs 
			WHERE user_id = $1 AND EXTRACT(HOUR FROM created_at) BETWEEN $2 AND $3
		`, userID, w.H1, w.H2).Scan(&count)
		res = append(res, domain.RhythmPoint{Window: w.Name, Count: count})
	}
	return res
}

func (r *analyticsRepository) getGrowthMindset(userID string) []domain.ThematicPoint {
	themes := map[string][]int{
		"Faith & Belief": {1, 112, 113, 114},
		"Wisdom & Stories": {12, 18, 20, 28},
		"Mercy & Peace": {55, 19, 21},
		"Action & Law": {2, 3, 4, 5},
		"Heart & Soul": {36, 67, 78},
	}

	res := []domain.ThematicPoint{}
	for theme, surahs := range themes {
		var count int
		// Convert surahs slice to string for query
		surahList := ""
		for i, s := range surahs {
			if i > 0 { surahList += "," }
			surahList += fmt.Sprintf("%d", s)
		}
		
		query := fmt.Sprintf(`
			SELECT COUNT(*) FROM user_activity_logs 
			WHERE user_id = $1 AND event_type = 'view_content' AND entity_type = 'surah'
			AND entity_id IN (%s)
		`, surahList)
		
		r.db.QueryRow(query, userID).Scan(&count)
		res = append(res, domain.ThematicPoint{Theme: theme, Value: count})
	}
	return res
}

func (r *analyticsRepository) calculateResilience(dates []string) float64 {
	if len(dates) < 2 { return 100.0 }
	
	parseDate := func(s string) time.Time { t, _ := time.Parse("2006-01-02", s); return t }
	
	totalGap := 0
	gaps := 0
	for i := 0; i < len(dates)-1; i++ {
		d1 := parseDate(dates[i])
		d2 := parseDate(dates[i+1])
		gap := int(d1.Sub(d2).Hours() / 24)
		if gap > 1 {
			totalGap += (gap - 1)
			gaps++
		}
	}
	
	if gaps == 0 { return 100.0 }
	avgGap := float64(totalGap) / float64(gaps)
	
	// Score from 0 to 100. 1 day gap is good, 10 days is bad.
	score := 100.0 - (avgGap * 7.0)
	if score < 0 { score = 0 }
	return score
}

func (r *analyticsRepository) calculateTadabburDepth(userID string) float64 {
	var totalTime int
	r.db.QueryRow(`
		SELECT COALESCE(SUM((metadata->>'duration')::int), 0) 
		FROM user_activity_logs 
		WHERE user_id = $1 AND event_type = 'play_audio'
	`, userID).Scan(&totalTime)

	var totalItems int
	r.db.QueryRow(`
		SELECT COUNT(*) FROM user_activity_logs 
		WHERE user_id = $1 AND event_type = 'play_audio'
	`, userID).Scan(&totalItems)

	if totalItems == 0 { return 0 }
	
	avgTimePerItem := float64(totalTime) / float64(totalItems)
	// If they listen more than 2 minutes (120s) per item on average, high depth
	depth := (avgTimePerItem / 120.0) * 100.0
	if depth > 100 { depth = 100 }
	return depth
}

func (r *analyticsRepository) AwardNewBadges(userID string) ([]string, error) {
	journey := &domain.SpiritualJourney{
		ReadingStats: []domain.ReadingStat{},
	}
	// We need streaks and stats for awardBadges to work
	rows, _ := r.db.Query(`SELECT DISTINCT TO_CHAR(created_at, 'YYYY-MM-DD') as date FROM user_activity_logs WHERE user_id = $1 ORDER BY date DESC`, userID)
	var dates []string
	for rows.Next() {
		var d string
		rows.Scan(&d)
		dates = append(dates, d)
	}
	journey.CurrentStreak, _ = calculateStreaks(dates)

	var totalAzkar int
	r.db.QueryRow("SELECT COUNT(*) FROM user_activity_logs WHERE user_id = $1 AND event_type = 'complete_azkar'", userID).Scan(&totalAzkar)
	journey.ReadingStats = append(journey.ReadingStats, domain.ReadingStat{Category: "Azkar", Value: totalAzkar})

	return r.awardBadges(userID, journey), nil
}


func (r *analyticsRepository) awardBadges(userID string, journey *domain.SpiritualJourney) []string {
	var newBadges []string
	if journey.CurrentStreak >= 7 { if r.awardBadge(userID, "streak_7") { newBadges = append(newBadges, "streak_7") } }
	if journey.CurrentStreak >= 30 { if r.awardBadge(userID, "streak_30") { newBadges = append(newBadges, "streak_30") } }
	
	totalAzkar := 0
	for _, s := range journey.ReadingStats {
		if s.Category == "Azkar" { totalAzkar = s.Value }
	}
	if totalAzkar >= 100 { if r.awardBadge(userID, "dhikr_100") { newBadges = append(newBadges, "dhikr_100") } }

	var audioCompletions int
	r.db.QueryRow("SELECT COUNT(DISTINCT entity_id) FROM user_activity_logs WHERE user_id = $1 AND event_type = 'complete_audio'", userID).Scan(&audioCompletions)
	if audioCompletions >= 1 { if r.awardBadge(userID, "audio_1") { newBadges = append(newBadges, "audio_1") } }
	if audioCompletions >= 10 { if r.awardBadge(userID, "audio_10") { newBadges = append(newBadges, "audio_10") } }

	rows, err := r.db.Query(`SELECT b.id, b.name, b.description, b.icon, ub.awarded_at FROM user_badges ub JOIN badges b ON ub.badge_id = b.id WHERE ub.user_id = $1 ORDER BY ub.awarded_at DESC`, userID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var b domain.AwardedBadge
			if err := rows.Scan(&b.ID, &b.Name, &b.Description, &b.Icon, &b.AwardedAt); err == nil { journey.Badges = append(journey.Badges, b) }
		}
	}
	return newBadges
}


func (r *analyticsRepository) predictMilestones(userID string, journey *domain.SpiritualJourney) {
	type requirement struct {
		ID     string
		Name   string
		Target int
		Unit   string
		Value  int
		Icon   string
	}

	totalAzkar := 0
	for _, s := range journey.ReadingStats {
		if s.Category == "Azkar" { totalAzkar = s.Value }
	}

	var audioCompletions int
	r.db.QueryRow("SELECT COUNT(DISTINCT entity_id) FROM user_activity_logs WHERE user_id = $1 AND event_type = 'complete_audio'", userID).Scan(&audioCompletions)

	reqs := []requirement{
		{"streak_7", "Faithful Starter", 7, "days", journey.CurrentStreak, "calendar"},
		{"streak_30", "Spiritual Warrior", 30, "days", journey.CurrentStreak, "trophy"},
		{"dhikr_100", "Dhikr Master", 100, "sets", totalAzkar, "heart"},
		{"audio_1", "First Listening", 1, "surah", audioCompletions, "headset"},
		{"audio_10", "Audio Devotee", 10, "surahs", audioCompletions, "musical-notes"},
	}

	for _, req := range reqs {
		alreadyAwarded := false
		for _, b := range journey.Badges {
			if b.ID == req.ID { alreadyAwarded = true; break }
		}

		if !alreadyAwarded {
			remaining := req.Target - req.Value
			if remaining > 0 {
				pct := (float64(req.Value) / float64(req.Target)) * 100
				journey.Predictions = append(journey.Predictions, domain.MilestonePrediction{
					Name:        req.Name,
					Remaining:   fmt.Sprintf("%d %s left", remaining, req.Unit),
					ProgressPct: pct,
					Icon:        req.Icon,
				})
			}
		}
	}
}

func (r *analyticsRepository) awardBadge(userID, badgeID string) bool {
	query := `INSERT INTO user_badges (user_id, badge_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`
	res, err := r.db.Exec(query, userID, badgeID)
	if err != nil { return false }
	rows, _ := res.RowsAffected()
	return rows > 0
}


func (r *analyticsRepository) IsJourneyPublic(userID string) (bool, error) {
	var public bool
	err := r.db.QueryRow("SELECT journey_public FROM users WHERE id = $1", userID).Scan(&public)
	return public, err
}

func (r *analyticsRepository) UpdatePrivacy(userID string, public bool) error {
	_, err := r.db.Exec("UPDATE users SET journey_public = $1 WHERE id = $2", public, userID)
	return err
}

func calculateStreaks(dates []string) (current, longest int) {
	if len(dates) == 0 { return 0, 0 }
	parseDate := func(s string) time.Time { t, _ := time.Parse("2006-01-02", s); return t }
	today := time.Now().Format("2006-01-02")
	yesterday := time.Now().AddDate(0, 0, -1).Format("2006-01-02")
	if dates[0] != today && dates[0] != yesterday { current = 0 } else {
		current = 1
		for i := 0; i < len(dates)-1; i++ {
			d1 := parseDate(dates[i]); d2 := parseDate(dates[i+1])
			if d1.AddDate(0, 0, -1).Equal(d2) { current++ } else { break }
		}
	}
	longest = 0; tempLongest := 0
	if len(dates) > 0 {
		tempLongest = 1; longest = 1
		for i := 0; i < len(dates)-1; i++ {
			d1 := parseDate(dates[i]); d2 := parseDate(dates[i+1])
			if d1.AddDate(0, 0, -1).Equal(d2) { tempLongest++ } else {
				if tempLongest > longest { longest = tempLongest }
				tempLongest = 1
			}
		}
		if tempLongest > longest { longest = tempLongest }
	}
	return current, longest
}

func (r *analyticsRepository) GetMonthlyRecap(userID, month string) (*domain.MonthlyRecap, error) {
	recap := &domain.MonthlyRecap{
		Month:          month,
		BadgesEarned:   []domain.AwardedBadge{},
		ActivityTrends: []domain.DailyCount{},
	}

	r.db.QueryRow(`
		SELECT COUNT(DISTINCT TO_CHAR(created_at, 'YYYY-MM-DD'))
		FROM user_activity_logs
		WHERE user_id = $1 AND TO_CHAR(created_at, 'YYYY-MM') = $2
	`, userID, month).Scan(&recap.TotalDays)

	r.db.QueryRow(`
		SELECT COUNT(DISTINCT entity_id)
		FROM user_activity_logs
		WHERE user_id = $1 AND event_type = 'view_content' AND entity_type = 'surah' 
		  AND TO_CHAR(created_at, 'YYYY-MM') = $2
	`, userID, month).Scan(&recap.TotalAyahs)

	r.db.QueryRow(`
		SELECT COUNT(*)
		FROM user_activity_logs
		WHERE user_id = $1 AND event_type = 'complete_azkar'
		  AND TO_CHAR(created_at, 'YYYY-MM') = $2
	`, userID, month).Scan(&recap.TotalAzkar)

	r.db.QueryRow(`
		SELECT COUNT(DISTINCT entity_id)
		FROM user_activity_logs
		WHERE user_id = $1 AND event_type = 'complete_audio'
		  AND TO_CHAR(created_at, 'YYYY-MM') = $2
	`, userID, month).Scan(&recap.TotalAudio)

	rows, err := r.db.Query(`
		SELECT b.id, b.name, b.description, b.icon, ub.awarded_at
		FROM user_badges ub
		JOIN badges b ON ub.badge_id = b.id
		WHERE ub.user_id = $1 AND TO_CHAR(ub.awarded_at, 'YYYY-MM') = $2
	`, userID, month)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var b domain.AwardedBadge
			if err := rows.Scan(&b.ID, &b.Name, &b.Description, &b.Icon, &b.AwardedAt); err == nil {
				recap.BadgesEarned = append(recap.BadgesEarned, b)
			}
		}
	}

	rows, err = r.db.Query(`
		SELECT TO_CHAR(created_at, 'YYYY-MM-DD') as date, COUNT(*)
		FROM user_activity_logs
		WHERE user_id = $1 AND TO_CHAR(created_at, 'YYYY-MM') = $2
		GROUP BY date
		ORDER BY date ASC
	`, userID, month)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var dc domain.DailyCount
			if err := rows.Scan(&dc.Date, &dc.Count); err == nil {
				recap.ActivityTrends = append(recap.ActivityTrends, dc)
			}
		}
	}

	return recap, nil
}


func (r *analyticsRepository) GetActivityCount(userID, eventType string, since time.Time) (int, error) {
	var count int
	query := `SELECT COUNT(*) FROM user_activity_logs WHERE user_id = $1 AND event_type = $2 AND created_at >= $3`
	err := r.db.QueryRow(query, userID, eventType, since).Scan(&count)
	return count, err
}


func (r *analyticsRepository) GetAudioStats(userID string) (*domain.AudioStats, error) {
	stats := &domain.AudioStats{
		TopReciters: []domain.ReciterStat{},
		TopSurahs:   []domain.SurahStat{},
	}

	rows, err := r.db.Query(`
		SELECT metadata->>'reciter' as reciter, COUNT(*) as count 
		FROM user_activity_logs 
		WHERE user_id = $1 AND event_type = 'play_audio' AND metadata->>'reciter' IS NOT NULL
		GROUP BY reciter 
		ORDER BY count DESC 
		LIMIT 5
	`, userID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var rs domain.ReciterStat
			if err := rows.Scan(&rs.Name, &rs.Count); err == nil {
				stats.TopReciters = append(stats.TopReciters, rs)
			}
		}
	}

	rows, err = r.db.Query(`
		SELECT metadata->>'title' as title, COUNT(*) as count 
		FROM user_activity_logs 
		WHERE user_id = $1 AND event_type = 'play_audio' AND metadata->>'title' IS NOT NULL
		GROUP BY title 
		ORDER BY count DESC 
		LIMIT 5
	`, userID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var ss domain.SurahStat
			if err := rows.Scan(&ss.Name, &ss.Count); err == nil {
				stats.TopSurahs = append(stats.TopSurahs, ss)
			}
		}
	}

	r.db.QueryRow(`
		SELECT COUNT(*) * 5 FROM user_activity_logs WHERE user_id = $1 AND event_type = 'play_audio'
	`, userID).Scan(&stats.TotalListeningTime)

	return stats, nil
}


