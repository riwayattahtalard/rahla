package impl

import (
	"errors"
	"fmt"
	"math/rand"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)


type circleService struct {
	repo          domain.CircleRepository
	analyticsRepo domain.AnalyticsRepository
}

func NewCircleService(repo domain.CircleRepository, analyticsRepo domain.AnalyticsRepository) service.CircleService {
	return &circleService{repo: repo, analyticsRepo: analyticsRepo}
}


func (u *circleService) CreateCircle(ownerID, name, description string) (*domain.Circle, error) {
	inviteCode := generateInviteCode()
	
	circle := &domain.Circle{
		Name:        name,
		Description: description,
		OwnerID:     ownerID,
		InviteCode:  inviteCode,
	}

	err := u.repo.Create(circle)
	if err != nil {
		return nil, err
	}

	// Owner automatically becomes a member
	err = u.repo.AddMember(circle.ID, ownerID)
	if err != nil {
		return nil, err
	}

	return circle, nil
}

func (u *circleService) JoinCircle(userID, inviteCode string) error {
	circle, err := u.repo.GetByInviteCode(inviteCode)
	if err != nil {
		return errors.New("invalid invite code")
	}

	return u.repo.AddMember(circle.ID, userID)
}

func (u *circleService) LeaveCircle(circleID, userID string) error {
	return u.repo.RemoveMember(circleID, userID)
}

func (u *circleService) GetMyCircles(userID string) ([]domain.Circle, error) {
	return u.repo.GetUserCircles(userID)
}

func (u *circleService) GetCircleDetails(circleID string) (*domain.Circle, []domain.CircleProgress, error) {
	circle, err := u.repo.GetByID(circleID)
	if err != nil {
		return nil, nil, err
	}

	leaderboard, err := u.repo.GetCircleLeaderboard(circleID)
	if err != nil {
		return nil, nil, err
	}

	circle.Badges, _ = u.repo.GetCircleBadges(circleID)

	return circle, leaderboard, nil
}


func (u *circleService) GetCircleAnalytics(circleID, userID string) (*domain.CircleAnalytics, error) {
	groupActivity, err := u.repo.GetCircleWeeklyActivity(circleID)
	if err != nil {
		return nil, err
	}

	userJourney, err := u.analyticsRepo.GetUserJourney(userID)
	if err != nil {
		return nil, err
	}

	analytics := &domain.CircleAnalytics{
		Labels:  []string{},
		Average: []float64{},
		User:    []float64{},
	}

	// Prepare last 7 days labels
	for i := 6; i >= 0; i-- {
		d := time.Now().AddDate(0, 0, -i).Format("2006-01-02")
		analytics.Labels = append(analytics.Labels, d[8:]) // Only day part

		// Find group avg
		var gVal float64 = 0
		for _, dc := range groupActivity {
			if dc.Date == d {
				gVal = float64(dc.Count)
				break
			}
		}
		analytics.Average = append(analytics.Average, gVal)

		// Find user val
		var uVal float64 = 0
		for _, dc := range userJourney.ActivityHeatmap {
			if dc.Date == d {
				uVal = float64(dc.Count)
				break
			}
		}
		analytics.User = append(analytics.User, uVal)
	}

	gl, _ := u.repo.GetGoalLeaderboard(circleID)
	analytics.GoalLeaderboard = gl

	return analytics, nil
}


func (u *circleService) GetCircleActivityFeed(circleID string) ([]domain.CircleActivity, error) {
	return u.repo.GetActivities(circleID)
}

func (u *circleService) NudgeMilestone(userID, badgeID string) error {
	circles, err := u.repo.GetUserCircles(userID)
	if err != nil {
		return err
	}

	for _, circle := range circles {
		actType := "badge_earned"
		meta := fmt.Sprintf(`{"badge_id": "%s"}`, badgeID)

		if len(badgeID) > 9 && badgeID[:9] == "GOAL_MET_" {
			actType = "goal_met"
			meta = fmt.Sprintf(`{"goal_type": "%s"}`, badgeID[9:])
		}

		activity := &domain.CircleActivity{
			CircleID:     circle.ID,
			UserID:       userID,
			ActivityType: actType,
			Metadata:     meta,
		}
		u.repo.LogActivity(activity)
	}

	return nil
}

func (u *circleService) SetCircleGoal(circleID, goalType string, target int, frequency string) error {
	goal := &domain.CircleGoal{
		CircleID:    circleID,
		GoalType:    goalType,
		TargetValue: target,
		Frequency:   frequency,
	}
	return u.repo.UpsertGoal(goal)
}

func (u *circleService) GetCircleGoals(circleID string) ([]domain.CircleGoalProgress, error) {
	goals, err := u.repo.GetGoals(circleID)
	if err != nil {
		return nil, err
	}

	var progress []domain.CircleGoalProgress
	for _, g := range goals {
		since := u.getTimeRange(g.Frequency)
		eventType := u.getEventType(g.GoalType)

		current, _ := u.repo.GetCircleMemberActivityCount(circleID, eventType, since)
		pct := (float64(current) / float64(g.TargetValue)) * 100
		if pct > 100 { pct = 100 }

		// Fetch detailed contributions
		contribs, _ := u.repo.GetCircleGoalContributions(circleID, eventType, since)
		for i, c := range contribs {
			if current > 0 {
				contribs[i].Pct = (float64(c.Value) / float64(current)) * 100
			}
		}

		progress = append(progress, domain.CircleGoalProgress{
			CircleGoal:    g,
			CurrentValue:  current,
			ProgressPct:   pct,
			Contributions: contribs,
		})
	}


	return progress, nil
}

func (u *circleService) getTimeRange(frequency string) time.Time {
	if frequency == "daily" {
		return time.Now().Truncate(24 * time.Hour)
	}
	now := time.Now()
	weekday := int(now.Weekday())
	if weekday == 0 { weekday = 7 }
	return now.AddDate(0, 0, -(weekday - 1)).Truncate(24 * time.Hour)
}

func (u *circleService) getEventType(goalType string) string {
	switch goalType {
	case "read_ayahs": return "view_content"
	case "complete_azkar": return "complete_azkar"
	case "listen_surahs": return "complete_audio"
	}
	return ""
}

func (u *circleService) CheckSharedGoalCompletion(userID, eventType string) error {
	circles, _ := u.repo.GetUserCircles(userID)
	for _, circle := range circles {
		goals, _ := u.repo.GetGoals(circle.ID)
		for _, g := range goals {
			if u.getEventType(g.GoalType) == eventType {
				since := u.getTimeRange(g.Frequency)
				current, _ := u.repo.GetCircleMemberActivityCount(circle.ID, eventType, since)
				if current == g.TargetValue {

					// Broadcast group celebration
					activity := &domain.CircleActivity{
						CircleID:     circle.ID,
						UserID:       "00000000-0000-0000-0000-000000000000", // System/Goal user
						ActivityType: "group_goal_met",
						Metadata:     fmt.Sprintf(`{"goal_type": "%s"}`, g.GoalType),
					}
					u.repo.LogActivity(activity)

					// Update Streak
					u.repo.UpdateStreak(circle.ID, g.GoalType)

					// Check for Circle Milestones

					totalHits, _ := u.repo.GetTotalCircleGoalHits(circle.ID)
					if totalHits == 1 {
						u.repo.AwardCircleBadge(&domain.CircleBadge{CircleID: circle.ID, Name: "Communal Pioneers", Icon: "people-circle"})
					} else if totalHits == 10 {
						u.repo.AwardCircleBadge(&domain.CircleBadge{CircleID: circle.ID, Name: "Spiritual Powerhouse", Icon: "flash"})
					}
				}

			}
		}
	}
	return nil
}

func (u *circleService) AddReflection(circleID, userID, content string) error {
	return u.repo.AddReflection(circleID, userID, content)
}

func (u *circleService) GetReflections(circleID string) ([]domain.CircleReflection, error) {
	return u.repo.GetReflections(circleID)
}

func (u *circleService) SetTheme(circleID, theme string) error {
	return u.repo.SetTheme(circleID, theme)
}

func (u *circleService) GetAllCircles() ([]domain.Circle, error) {
	return u.repo.GetAllCircles()
}

func (u *circleService) DeleteCircle(id string) error {
	return u.repo.Delete(id)
}

func (u *circleService) GetGlobalStats() (map[string]interface{}, error) {
	return u.repo.GetGlobalStats()
}








func generateInviteCode() string {
	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	b := make([]byte, 6)
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	for i := range b {
		b[i] = charset[r.Intn(len(charset))]
	}
	return string(b)
}
