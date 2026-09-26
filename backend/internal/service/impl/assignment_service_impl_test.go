package impl

import (
	"testing"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type fakeAssignRepo struct {
	owner   string
	members map[string]bool
	created []domain.CircleAssignment
}

// Membership implements domain.CircleAccess for the test.
func (f *fakeAssignRepo) Membership(_ string, u string) (bool, bool, error) {
	return f.members[u] || u == f.owner, u == f.owner, nil
}
func (f *fakeAssignRepo) List(string, string) ([]domain.CircleAssignment, error) {
	return f.created, nil
}
func (f *fakeAssignRepo) Get(string, int) (*domain.CircleAssignment, error) {
	return &domain.CircleAssignment{ID: 1, LessonID: 7}, nil
}
func (f *fakeAssignRepo) Create(a *domain.CircleAssignment, _ string) error {
	f.created = append(f.created, *a)
	return nil
}
func (f *fakeAssignRepo) Delete(string, int) error { return nil }
func (f *fakeAssignRepo) Report(string, int) ([]domain.MemberReport, error) {
	return []domain.MemberReport{{UserID: "m"}}, nil
}

func TestAssignmentPermissions(t *testing.T) {
	repo := &fakeAssignRepo{owner: "teacher", members: map[string]bool{"student": true}}
	svc := NewAssignmentService(repo, repo)

	if err := svc.Assign("c", "student", &domain.CircleAssignment{LessonID: 7}); status(err) != 403 {
		t.Fatalf("student must not assign, got %v", err)
	}
	if err := svc.Assign("c", "teacher", &domain.CircleAssignment{LessonID: 7, Note: "  review before Friday  "}); err != nil {
		t.Fatal(err)
	}
	if repo.created[0].Note != "review before Friday" || repo.created[0].CircleID != "c" {
		t.Fatalf("assignment not normalised: %+v", repo.created[0])
	}
	if err := svc.Assign("c", "teacher", &domain.CircleAssignment{}); status(err) != 400 {
		t.Fatalf("missing lesson should be 400, got %v", err)
	}

	if _, isTeacher, err := svc.List("c", "student"); err != nil || isTeacher {
		t.Fatalf("student list: teacher=%v err=%v", isTeacher, err)
	}
	if _, isTeacher, _ := svc.List("c", "teacher"); !isTeacher {
		t.Fatal("owner should be reported as teacher")
	}
	if _, _, err := svc.List("c", "stranger"); status(err) != 403 {
		t.Fatalf("non-member must not list, got %v", err)
	}

	if _, err := svc.Report("c", "student", 1); status(err) != 403 {
		t.Fatalf("student must not see the class report, got %v", err)
	}
	if rep, err := svc.Report("c", "teacher", 1); err != nil || len(rep.Members) != 1 {
		t.Fatalf("teacher report: %v %v", rep, err)
	}
	if err := svc.Remove("c", "student", 1); status(err) != 403 {
		t.Fatalf("student must not remove, got %v", err)
	}
}
