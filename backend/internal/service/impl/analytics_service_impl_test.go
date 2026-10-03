package impl

import (
	"strings"
	"testing"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

// loggingAnalyticsRepo records LogActivity calls; nothing else is reached when
// the event is rejected (and the consequences are best effort otherwise).
type loggingAnalyticsRepo struct {
	domain.AnalyticsRepository
	logged []string
}

func (r *loggingAnalyticsRepo) LogActivity(a *domain.UserActivity) error {
	r.logged = append(r.logged, a.EventType)
	return nil
}

func TestClientEventsAreAllowlisted(t *testing.T) {
	repo := &loggingAnalyticsRepo{}
	svc := &analyticsService{repo: repo}

	for _, forged := range []string{"learn_session", "complete_azkar", "anything"} {
		if err := svc.RecordClientEvent("u1", forged, "lesson", "1", map[string]interface{}{"mode": "challenge", "passed": true}); status(err) != 400 {
			t.Errorf("%s: want 400, got %v", forged, err)
		}
	}
	if err := svc.RecordClientEvent("u1", "view_content", "surah", strings.Repeat("9", 100), nil); status(err) != 400 {
		t.Errorf("oversized entity id: want 400, got %v", err)
	}
	if err := svc.RecordClientEvent("u1", "view_content", "surah", "1", map[string]interface{}{"x": strings.Repeat("a", 5000)}); status(err) != 400 {
		t.Errorf("oversized metadata: want 400, got %v", err)
	}
	if len(repo.logged) != 0 {
		t.Fatalf("rejected events were logged: %v", repo.logged)
	}
}
