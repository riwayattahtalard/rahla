package impl

import (
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type fakeKidsRepo struct {
	kids     map[int]*domain.KidProfile
	progress map[int]map[string]int
	nextID   int
}

func newFakeKidsRepo() *fakeKidsRepo {
	return &fakeKidsRepo{kids: map[int]*domain.KidProfile{}, progress: map[int]map[string]int{}}
}

func (f *fakeKidsRepo) ListKids(parentID string) ([]domain.KidProfile, error) {
	var out []domain.KidProfile
	for _, k := range f.kids {
		if k.ParentID == parentID {
			out = append(out, *k)
		}
	}
	return out, nil
}
func (f *fakeKidsRepo) GetKid(id int) (*domain.KidProfile, error) {
	if k, ok := f.kids[id]; ok {
		c := *k
		return &c, nil
	}
	return nil, nil
}
func (f *fakeKidsRepo) CountKids(parentID string) (int, error) {
	kids, _ := f.ListKids(parentID)
	return len(kids), nil
}
func (f *fakeKidsRepo) CreateKid(k *domain.KidProfile) error {
	f.nextID++
	k.ID = f.nextID
	c := *k
	f.kids[k.ID] = &c
	return nil
}
func (f *fakeKidsRepo) UpdateKid(k *domain.KidProfile) error { c := *k; f.kids[k.ID] = &c; return nil }
func (f *fakeKidsRepo) DeleteKid(id int) error               { delete(f.kids, id); return nil }
func (f *fakeKidsRepo) Progress(kidID int) ([]domain.KidLessonProgress, error) {
	var out []domain.KidLessonProgress
	for key, stars := range f.progress[kidID] {
		out = append(out, domain.KidLessonProgress{LessonKey: key, Stars: stars, UpdatedAt: time.Now()})
	}
	return out, nil
}
func (f *fakeKidsRepo) SaveProgress(kidID int, key string, stars int) (*domain.KidLessonProgress, error) {
	if f.progress[kidID] == nil {
		f.progress[kidID] = map[string]int{}
	}
	if stars > f.progress[kidID][key] {
		f.progress[kidID][key] = stars
	}
	return &domain.KidLessonProgress{LessonKey: key, Stars: f.progress[kidID][key]}, nil
}

func TestKidsProfilesBelongToTheirParent(t *testing.T) {
	svc := NewKidsService(newFakeKidsRepo())
	kid, err := svc.CreateKid("mum", "  Maryam ", "owl")
	if err != nil || kid.Name != "Maryam" {
		t.Fatalf("create: %+v %v", kid, err)
	}
	if _, err := svc.Progress("stranger", kid.ID); status(err) != 404 {
		t.Fatalf("another parent must get 404, got %v", err)
	}
	if _, err := svc.CompleteLesson("stranger", kid.ID, "letters-1", 0); status(err) != 404 {
		t.Fatalf("another parent must not record progress, got %v", err)
	}
	if err := svc.DeleteKid("stranger", kid.ID); status(err) != 404 {
		t.Fatalf("another parent must not delete, got %v", err)
	}
	if _, err := svc.UpdateKid("mum", kid.ID, "Maryam", "dragon"); status(err) != 400 {
		t.Fatalf("unknown avatar must be 400, got %v", err)
	}
}

func TestKidsProfileValidationAndLimit(t *testing.T) {
	svc := NewKidsService(newFakeKidsRepo())
	if _, err := svc.CreateKid("p", "   ", "cat"); status(err) != 400 {
		t.Fatalf("empty name must be 400, got %v", err)
	}
	for i := 0; i < domain.MaxKidsPerParent; i++ {
		if _, err := svc.CreateKid("p", "Kid", "cat"); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := svc.CreateKid("p", "One too many", "cat"); status(err) != 400 {
		t.Fatalf("7th child must be refused, got %v", err)
	}
}

func TestKidsLessonsUnlockInOrderAndEarnStickers(t *testing.T) {
	svc := NewKidsService(newFakeKidsRepo())
	kid, _ := svc.CreateKid("p", "Adam", "lion")

	if _, err := svc.CompleteLesson("p", kid.ID, "letters-2", 0); status(err) != 403 {
		t.Fatalf("letters-2 must be locked before letters-1, got %v", err)
	}
	if _, err := svc.CompleteLesson("p", kid.ID, "nope-1", 0); status(err) != 404 {
		t.Fatalf("unknown lesson must be 404, got %v", err)
	}

	letters := svc.Curriculum()[0]
	var last *domain.LessonResult
	for i, l := range letters.Lessons {
		res, err := svc.CompleteLesson("p", kid.ID, l.Key, i) // more mistakes each time
		if err != nil {
			t.Fatalf("%s: %v", l.Key, err)
		}
		if i < len(letters.Lessons)-1 && res.EarnedSticker != "" {
			t.Fatalf("sticker earned too early on %s", l.Key)
		}
		last = res
	}
	if last.EarnedSticker != letters.Sticker {
		t.Fatalf("finishing the unit must earn %q, got %q", letters.Sticker, last.EarnedSticker)
	}
	// Replaying keeps the best stars and does not award the sticker again.
	again, err := svc.CompleteLesson("p", kid.ID, letters.Lessons[0].Key, 5)
	if err != nil || again.EarnedSticker != "" || again.Progress.Stars != 3 {
		t.Fatalf("replay: %+v %v", again, err)
	}

	kids, _ := svc.ListKids("p")
	if len(kids) != 1 || kids[0].LessonsDone != len(letters.Lessons) || len(kids[0].Stickers) != 1 || kids[0].Lessons != 51 ||
		kids[0].WeekLessons != len(letters.Lessons) || kids[0].WeekStars != kids[0].Stars {
		t.Fatalf("summary: %+v", kids)
	}
}
