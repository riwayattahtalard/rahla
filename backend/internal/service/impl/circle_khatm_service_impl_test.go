package impl

import (
	"strings"
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

// An in-memory circle: "owner" owns it, "ana" is a member, "out" is not.
type fakeCircleAccess struct{}

func (fakeCircleAccess) Membership(circleID, userID string) (bool, bool, error) {
	if circleID != "c1" && circleID != "c2" {
		return false, false, apperror.NotFound("circle not found")
	}
	switch userID {
	case "owner":
		return true, true, nil
	case "ana", "bilal":
		return true, false, nil
	}
	return false, false, nil
}

type fakeCircleKhatmRepo struct {
	khatms map[int]*domain.CircleKhatm
	next   int
}

func (f *fakeCircleKhatmRepo) List(circleID string) ([]domain.CircleKhatm, error) {
	out := []domain.CircleKhatm{}
	for _, k := range f.khatms {
		if k.CircleID == circleID {
			out = append(out, *k)
		}
	}
	return out, nil
}
func (f *fakeCircleKhatmRepo) Get(id int) (*domain.CircleKhatm, error) {
	k, ok := f.khatms[id]
	if !ok {
		return nil, apperror.NotFound("khatm not found")
	}
	c := *k
	c.Parts = append([]domain.CircleKhatmPart(nil), k.Parts...)
	return &c, nil
}
func (f *fakeCircleKhatmRepo) CountActive(circleID string) (int, error) {
	n := 0
	for _, k := range f.khatms {
		if k.CircleID == circleID && k.CompletedAt == nil {
			n++
		}
	}
	return n, nil
}
func (f *fakeCircleKhatmRepo) Create(circleID, userID, title string) (*domain.CircleKhatm, error) {
	f.next++
	by := userID
	k := &domain.CircleKhatm{ID: f.next, CircleID: circleID, Title: title, CreatedBy: &by}
	for j := 1; j <= 30; j++ {
		k.Parts = append(k.Parts, domain.CircleKhatmPart{Juz: j})
	}
	if f.khatms == nil {
		f.khatms = map[int]*domain.CircleKhatm{}
	}
	f.khatms[k.ID] = k
	return f.Get(k.ID)
}
func (f *fakeCircleKhatmRepo) Delete(id int) error { delete(f.khatms, id); return nil }
func (f *fakeCircleKhatmRepo) part(id, juz int) *domain.CircleKhatmPart {
	return &f.khatms[id].Parts[juz-1]
}
func (f *fakeCircleKhatmRepo) Claim(id, juz int, userID string) (bool, error) {
	p := f.part(id, juz)
	if p.UserID != nil {
		return false, nil
	}
	u := userID
	p.UserID = &u
	return true, nil
}
func (f *fakeCircleKhatmRepo) Release(id, juz int, userID string) error {
	if p := f.part(id, juz); p.UserID != nil && *p.UserID == userID {
		p.UserID, p.DoneAt = nil, nil
	}
	return nil
}
func (f *fakeCircleKhatmRepo) SetDone(id, juz int, userID string, done bool) (bool, error) {
	p := f.part(id, juz)
	if p.UserID == nil || *p.UserID != userID {
		return false, nil
	}
	if done {
		now := time.Now()
		p.DoneAt = &now
	} else {
		p.DoneAt = nil
	}
	return true, nil
}
func (f *fakeCircleKhatmRepo) CompleteIfFull(id int) (bool, error) {
	k := f.khatms[id]
	for _, p := range k.Parts {
		if p.DoneAt == nil {
			return false, nil
		}
	}
	now := time.Now()
	k.CompletedAt = &now
	return true, nil
}

func TestCircleKhatmFlow(t *testing.T) {
	repo := &fakeCircleKhatmRepo{}
	svc := NewCircleKhatmService(repo, fakeCircleAccess{})

	if _, err := svc.Create("c1", "out", ""); statusOf(err) != 403 {
		t.Fatalf("a non-member can't start one, got %v", err)
	}
	k, err := svc.Create("c1", "ana", "Ramadan 1448")
	if err != nil {
		t.Fatal(err)
	}

	if _, err := svc.Claim("c1", k.ID, 1, "ana"); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Claim("c1", k.ID, 1, "bilal"); statusOf(err) != 409 {
		t.Fatalf("a taken juz can't be taken again, got %v", err)
	}
	if _, err := svc.SetDone("c1", k.ID, 1, "bilal", true); statusOf(err) != 403 {
		t.Fatalf("only its reader marks a juz read, got %v", err)
	}
	if _, err := svc.Claim("c1", k.ID, 31, "ana"); statusOf(err) != 400 {
		t.Fatalf("juz 31 doesn't exist, got %v", err)
	}
	if _, err := svc.Claim("c2", k.ID, 2, "ana"); statusOf(err) != 404 {
		t.Fatalf("another circle's khatm is not found, got %v", err)
	}

	// Ana reads all 30: the khatm completes, and is then closed.
	for j := 1; j <= 30; j++ {
		if j > 1 {
			if _, err := svc.Claim("c1", k.ID, j, "ana"); err != nil {
				t.Fatal(err)
			}
		}
		if k, err = svc.SetDone("c1", k.ID, j, "ana", true); err != nil {
			t.Fatal(err)
		}
	}
	if k.CompletedAt == nil {
		t.Fatal("30 juz read: the khatm is complete")
	}
	if _, err := svc.Release("c1", k.ID, 3, "ana"); statusOf(err) != 409 {
		t.Fatalf("a complete khatm can't change, got %v", err)
	}
}

func TestCircleKhatmLimitsAndDelete(t *testing.T) {
	repo := &fakeCircleKhatmRepo{}
	svc := NewCircleKhatmService(repo, fakeCircleAccess{})
	var first *domain.CircleKhatm
	for i := 0; i < domain.MaxActiveCircleKhatms; i++ {
		k, err := svc.Create("c1", "ana", "")
		if err != nil {
			t.Fatal(err)
		}
		if first == nil {
			first = k
		}
	}
	if _, err := svc.Create("c1", "ana", ""); statusOf(err) != 409 {
		t.Fatalf("a 4th khatm in progress must be refused, got %v", err)
	}
	if err := svc.Delete("c1", first.ID, "bilal"); statusOf(err) != 403 {
		t.Fatalf("another member can't delete it, got %v", err)
	}
	if err := svc.Delete("c1", first.ID, "owner"); err != nil {
		t.Fatalf("the circle owner can: %v", err)
	}
	if _, err := svc.Create("c1", "ana", strings.Repeat("k", 81)); statusOf(err) != 400 {
		t.Fatalf("an 80+ character title must be refused, got %v", err)
	}
}
