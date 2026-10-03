package impl

import (
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"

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
	name = strings.TrimSpace(name)
	if len(name) < 2 || len(name) > 80 {
		return nil, apperror.Validation("circle name must be 2 to 80 characters")
	}
	if len(description) > 500 {
		return nil, apperror.Validation("description is too long (500 characters max)")
	}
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
	circle, err := u.repo.GetByInviteCode(strings.ToUpper(strings.TrimSpace(inviteCode)))
	if err != nil {
		return apperror.NotFound("invalid invite code")
	}

	return u.repo.AddMember(circle.ID, userID)
}

// RemoveMember: the owner takes a member out of the circle (not themselves:
// they leave instead).
func (u *circleService) RemoveMember(circleID, ownerID, memberID string) error {
	if err := u.requireOwner(circleID, ownerID); err != nil {
		return err
	}
	if memberID == ownerID {
		return apperror.BadRequest("the owner can't remove themselves")
	}
	return u.repo.RemoveMember(circleID, memberID)
}

func (u *circleService) LeaveCircle(circleID, userID string) error {
	return u.repo.RemoveMember(circleID, userID)
}

func (u *circleService) GetMyCircles(userID string) ([]domain.Circle, error) {
	return u.repo.GetUserCircles(userID)
}

func (u *circleService) GetCircleDetails(circleID, userID string) (*domain.Circle, []domain.CircleProgress, error) {
	if err := u.requireMember(circleID, userID); err != nil {
		return nil, nil, err
	}
	circle, err := u.repo.GetByID(circleID)
	if err != nil {
		return nil, nil, err
	}

	leaderboard, err := u.repo.GetCircleLeaderboard(circleID)
	if err != nil {
		return nil, nil, err
	}

	if circle.Badges, err = u.repo.GetCircleBadges(circleID); err != nil {
		return nil, nil, err
	}

	return circle, leaderboard, nil
}

func (u *circleService) GetCircleAnalytics(circleID, userID string) (*domain.CircleAnalytics, error) {
	if err := u.requireMember(circleID, userID); err != nil {
		return nil, err
	}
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

	if analytics.GoalLeaderboard, err = u.repo.GetGoalLeaderboard(circleID); err != nil {
		return nil, err
	}

	return analytics, nil
}

func (u *circleService) GetCircleActivityFeed(circleID, userID string) ([]domain.CircleActivity, error) {
	if err := u.requireMember(circleID, userID); err != nil {
		return nil, err
	}
	return u.repo.GetActivities(circleID, userID)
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

func (u *circleService) SetCircleGoal(circleID, userID, goalType string, target int, frequency string) error {
	if err := u.requireOwner(circleID, userID); err != nil {
		return err
	}
	if domain.GoalEventTypes[goalType] == "" || !domain.GoalFrequencies[frequency] || target < 1 || target > domain.MaxGoalTarget {
		return apperror.Validation("invalid goal")
	}
	goal := &domain.CircleGoal{
		CircleID:    circleID,
		GoalType:    goalType,
		TargetValue: target,
		Frequency:   frequency,
	}
	return u.repo.UpsertGoal(goal)
}

func (u *circleService) GetCircleGoals(circleID, userID string) ([]domain.CircleGoalProgress, error) {
	if err := u.requireMember(circleID, userID); err != nil {
		return nil, err
	}
	goals, err := u.repo.GetGoals(circleID)
	if err != nil {
		return nil, err
	}

	var progress []domain.CircleGoalProgress
	for _, g := range goals {
		since := domain.GoalPeriodStart(g.Frequency, time.Now())
		eventType := domain.GoalEventTypes[g.GoalType]

		current, err := u.repo.GetCircleMemberActivityCount(circleID, eventType, since)
		if err != nil {
			return nil, err
		}
		pct := domain.ProgressPct(current, g.TargetValue)

		contribs, err := u.repo.GetCircleGoalContributions(circleID, eventType, since)
		if err != nil {
			return nil, err
		}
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

// CheckSharedGoalCompletion celebrates, in each of the user's circles, a shared goal
// that this user's event has just completed.
func (u *circleService) CheckSharedGoalCompletion(userID, eventType string, amount int) error {
	circles, err := u.repo.GetUserCircles(userID)
	if err != nil {
		return err
	}
	var errs []error
	for _, circle := range circles {
		goals, err := u.repo.GetGoals(circle.ID)
		if err != nil {
			errs = append(errs, err)
			continue
		}
		for _, g := range goals {
			if domain.GoalEventTypes[g.GoalType] != eventType {
				continue
			}
			current, err := u.repo.GetCircleMemberActivityCount(circle.ID, eventType, domain.GoalPeriodStart(g.Frequency, time.Now()))
			if err != nil {
				errs = append(errs, err)
				continue
			}
			if domain.JustReached(current, g.TargetValue, amount) { // taken across by this event: celebrate once
				errs = append(errs, u.celebrateGoal(circle.ID, userID, g.GoalType))
			}
		}
	}
	return errors.Join(errs...)
}

func (u *circleService) celebrateGoal(circleID, userID, goalType string) error {
	metadata, _ := json.Marshal(map[string]string{"goal_type": goalType}) // a map of strings always marshals
	// Credited to the member whose action completed the goal: user_id references users,
	// so the former all-zero "system" id made this insert fail silently.
	if err := u.repo.LogActivity(&domain.CircleActivity{
		CircleID:     circleID,
		UserID:       userID,
		ActivityType: "group_goal_met",
		Metadata:     string(metadata),
	}); err != nil {
		return err
	}
	if err := u.repo.UpdateStreak(circleID, goalType); err != nil {
		return err
	}
	totalHits, err := u.repo.GetTotalCircleGoalHits(circleID)
	if err != nil {
		return err
	}
	switch totalHits {
	case 1:
		return u.repo.AwardCircleBadge(&domain.CircleBadge{CircleID: circleID, Name: "Communal Pioneers", Icon: "people-circle"})
	case 10:
		return u.repo.AwardCircleBadge(&domain.CircleBadge{CircleID: circleID, Name: "Spiritual Powerhouse", Icon: "flash"})
	}
	return nil
}

func (u *circleService) AddReflection(circleID, userID, content string) error {
	if err := u.requireMember(circleID, userID); err != nil {
		return err
	}
	content = strings.TrimSpace(content)
	if content == "" || len(content) > maxReflectionLength {
		return apperror.Validation("a reflection must be 1 to 1000 characters")
	}
	return u.repo.AddReflection(circleID, userID, content)
}

func (u *circleService) GetReflections(circleID, userID string) ([]domain.CircleReflection, error) {
	if err := u.requireMember(circleID, userID); err != nil {
		return nil, err
	}
	return u.repo.GetReflections(circleID, userID)
}

func (u *circleService) SetTheme(circleID, userID, theme string) error {
	if err := u.requireOwner(circleID, userID); err != nil {
		return err
	}
	if !validThemes[theme] {
		return apperror.Validation("unknown theme")
	}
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

// generateInviteCode returns 8 characters from an unambiguous alphabet
// (no 0/O, 1/I), drawn with crypto/rand: codes must not be guessable.
func generateInviteCode() string {
	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	b := make([]byte, 8)
	for i := range b {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(charset))))
		if err != nil {
			panic(fmt.Sprintf("crypto/rand unavailable: %v", err))
		}
		b[i] = charset[n.Int64()]
	}
	return string(b)
}

// ── Access policy ────────────────────────────────────────────────────────────

func (u *circleService) requireMember(circleID, userID string) error {
	member, _, err := u.repo.Membership(circleID, userID)
	if err != nil {
		return err
	}
	if !member {
		return apperror.Forbidden("you are not a member of this circle")
	}
	return nil
}

func (u *circleService) requireOwner(circleID, userID string) error {
	_, owner, err := u.repo.Membership(circleID, userID)
	if err != nil {
		return err
	}
	if !owner {
		return apperror.Forbidden("only the circle owner can do this")
	}
	return nil
}

var validThemes = map[string]bool{"default": true, "gold": true, "emerald": true, "rose": true}

const maxReflectionLength = 1000
