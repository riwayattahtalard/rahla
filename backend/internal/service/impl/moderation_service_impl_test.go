package impl

import (
	"testing"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

// fakeModerationRepo: reflection "r1" by "author" in circle "c".
type fakeModerationRepo struct {
	domain.ModerationRepository
	reports  []string
	deleted  []string
	resolved []string
	blocks   [][2]string
}

func (f *fakeModerationRepo) ReflectionOwner(id string) (string, string, error) {
	if id != "r1" {
		return "", "", apperror.NotFound("reflection not found")
	}
	return "c", "author", nil
}
func (f *fakeModerationRepo) ReportReflection(id, by, _ string) error {
	f.reports = append(f.reports, by)
	return nil
}
func (f *fakeModerationRepo) DeleteReflection(id string) error {
	f.deleted = append(f.deleted, id)
	return nil
}
func (f *fakeModerationRepo) ResolveReports(id string) error {
	f.resolved = append(f.resolved, id)
	return nil
}
func (f *fakeModerationRepo) Block(a, b string) error {
	f.blocks = append(f.blocks, [2]string{a, b})
	return nil
}

// circle "c": owner "owner", members "author" and "member".
type fakeAccess struct{}

func (fakeAccess) Membership(circleID, u string) (bool, bool, error) {
	if circleID != "c" {
		return false, false, apperror.NotFound("circle not found")
	}
	return u == "owner" || u == "author" || u == "member", u == "owner", nil
}

func TestReportingReflections(t *testing.T) {
	repo := &fakeModerationRepo{}
	svc := NewModerationService(repo, fakeAccess{})
	if err := svc.ReportReflection("stranger", "c", "r1", "spam"); status(err) != 403 {
		t.Errorf("stranger: want 403, got %v", err)
	}
	if err := svc.ReportReflection("author", "c", "r1", ""); status(err) != 400 {
		t.Errorf("own reflection: want 400, got %v", err)
	}
	if err := svc.ReportReflection("member", "other", "r1", ""); status(err) != 404 {
		t.Errorf("reflection of another circle: want 404, got %v", err)
	}
	if err := svc.ReportReflection("member", "c", "r1", "insulting"); err != nil || len(repo.reports) != 1 {
		t.Fatalf("member report: %v (%v)", err, repo.reports)
	}
}

func TestDeletingReflections(t *testing.T) {
	repo := &fakeModerationRepo{}
	svc := NewModerationService(repo, fakeAccess{})
	if err := svc.DeleteReflection("member", "c", "r1"); status(err) != 403 {
		t.Errorf("another member: want 403, got %v", err)
	}
	for _, who := range []string{"author", "owner"} {
		if err := svc.DeleteReflection(who, "c", "r1"); err != nil {
			t.Errorf("%s: %v", who, err)
		}
	}
	if len(repo.deleted) != 2 {
		t.Fatalf("deleted %v", repo.deleted)
	}
}

func TestBlockingAndReview(t *testing.T) {
	repo := &fakeModerationRepo{}
	svc := NewModerationService(repo, fakeAccess{})
	if err := svc.Block("u1", "u1"); status(err) != 400 {
		t.Errorf("blocking yourself: want 400, got %v", err)
	}
	if err := svc.Block("u1", "u2"); err != nil || len(repo.blocks) != 1 {
		t.Errorf("block: %v", err)
	}
	if err := svc.ResolveReports("r1", "ban"); status(err) != 400 {
		t.Errorf("unknown action: want 400, got %v", err)
	}
	_ = svc.ResolveReports("r1", "dismiss")
	_ = svc.ResolveReports("r1", "delete")
	if len(repo.resolved) != 1 || len(repo.deleted) != 1 {
		t.Fatalf("resolved %v, deleted %v", repo.resolved, repo.deleted)
	}
}
