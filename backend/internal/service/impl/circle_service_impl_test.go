package impl

import (
	"testing"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

// fakeCircleRepo implements only what the access policy tests touch.
type fakeCircleRepo struct {
	domain.CircleRepository
	owner       string
	members     map[string]bool
	reflections int
	theme       string
	goals       int
	created     *domain.Circle
	removed     []string
}

func (f *fakeCircleRepo) Membership(_ string, u string) (bool, bool, error) {
	return f.members[u] || u == f.owner, u == f.owner, nil
}
func (f *fakeCircleRepo) GetReflections(string, string) ([]domain.CircleReflection, error) {
	return nil, nil
}
func (f *fakeCircleRepo) AddReflection(string, string, string) error { f.reflections++; return nil }
func (f *fakeCircleRepo) SetTheme(_ string, t string) error          { f.theme = t; return nil }
func (f *fakeCircleRepo) UpsertGoal(*domain.CircleGoal) error        { f.goals++; return nil }
func (f *fakeCircleRepo) GetActivities(string, string) ([]domain.CircleActivity, error) {
	return nil, nil
}
func (f *fakeCircleRepo) RemoveMember(_ string, u string) error {
	f.removed = append(f.removed, u)
	return nil
}
func (f *fakeCircleRepo) Create(c *domain.Circle) error  { f.created = c; return nil }
func (f *fakeCircleRepo) AddMember(string, string) error { return nil }

func newCircleFixture() (*fakeCircleRepo, *circleService) {
	repo := &fakeCircleRepo{owner: "owner", members: map[string]bool{"member": true}}
	return repo, &circleService{repo: repo}
}

func TestCircleReadsRequireMembership(t *testing.T) {
	_, svc := newCircleFixture()
	if _, err := svc.GetReflections("c", "stranger"); status(err) != 403 {
		t.Fatalf("stranger reading reflections: want 403, got %v", err)
	}
	if _, err := svc.GetCircleActivityFeed("c", "stranger"); status(err) != 403 {
		t.Fatalf("stranger reading activity: want 403, got %v", err)
	}
	if _, err := svc.GetReflections("c", "member"); err != nil {
		t.Fatalf("member should read: %v", err)
	}
}

func TestCircleWritesFollowRoles(t *testing.T) {
	repo, svc := newCircleFixture()

	if err := svc.AddReflection("c", "stranger", "hello"); status(err) != 403 {
		t.Fatalf("stranger posting: want 403, got %v", err)
	}
	if err := svc.AddReflection("c", "member", "   "); status(err) != 400 {
		t.Fatalf("empty reflection: want 400, got %v", err)
	}
	if err := svc.AddReflection("c", "member", "Alhamdulillah"); err != nil || repo.reflections != 1 {
		t.Fatalf("member posting failed: %v", err)
	}

	if err := svc.SetTheme("c", "member", "gold"); status(err) != 403 {
		t.Fatalf("member changing theme: want 403, got %v", err)
	}
	if err := svc.SetTheme("c", "owner", "neon"); status(err) != 400 {
		t.Fatalf("unknown theme: want 400, got %v", err)
	}
	if err := svc.SetTheme("c", "owner", "gold"); err != nil || repo.theme != "gold" {
		t.Fatalf("owner theme change failed: %v", err)
	}

	if err := svc.SetCircleGoal("c", "member", "read_ayahs", 10, "weekly"); status(err) != 403 {
		t.Fatalf("member setting goal: want 403, got %v", err)
	}
	if err := svc.SetCircleGoal("c", "owner", "hack", 10, "weekly"); status(err) != 400 {
		t.Fatalf("invalid goal type: want 400, got %v", err)
	}
	if err := svc.SetCircleGoal("c", "owner", "read_ayahs", 10, "weekly"); err != nil || repo.goals != 1 {
		t.Fatalf("owner goal failed: %v", err)
	}
}

func TestInviteCodesAreRandomAndUnambiguous(t *testing.T) {
	seen := map[string]bool{}
	for i := 0; i < 2000; i++ {
		c := generateInviteCode()
		if len(c) != 8 {
			t.Fatalf("code %q should have 8 characters", c)
		}
		for _, ch := range c {
			if ch == '0' || ch == 'O' || ch == '1' || ch == 'I' {
				t.Fatalf("ambiguous character in %q", c)
			}
		}
		if seen[c] {
			t.Fatalf("duplicate code %q in 2000 draws", c)
		}
		seen[c] = true
	}
}

func TestCreateCircleValidatesName(t *testing.T) {
	repo, svc := newCircleFixture()
	if _, err := svc.CreateCircle("u", " x ", ""); status(err) != 400 {
		t.Fatalf("1-char name: want 400, got %v", err)
	}
	if _, err := svc.CreateCircle("u", "  Hifz circle ", ""); err != nil || repo.created.Name != "Hifz circle" {
		t.Fatalf("valid name rejected or not trimmed: %v %+v", err, repo.created)
	}
}

func TestOnlyTheOwnerRemovesMembers(t *testing.T) {
	repo, svc := newCircleFixture()
	if err := svc.RemoveMember("c", "member", "owner"); status(err) != 403 {
		t.Fatalf("member removing the owner: want 403, got %v", err)
	}
	if err := svc.RemoveMember("c", "owner", "owner"); status(err) != 400 {
		t.Fatalf("owner removing themselves: want 400, got %v", err)
	}
	if err := svc.RemoveMember("c", "owner", "member"); err != nil || len(repo.removed) != 1 {
		t.Fatalf("owner removing a member: err %v, removed %v", err, repo.removed)
	}
}
