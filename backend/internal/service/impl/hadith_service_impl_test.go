package impl

import (
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type fakeHadithRepo struct {
	domain.HadithRepository
	collections map[string]*domain.HadithCollection
	published   int
	asked       []int
}

func (f *fakeHadithRepo) Collection(slug string) (*domain.HadithCollection, error) {
	return f.collections[slug], nil
}
func (f *fakeHadithRepo) Hadiths(slug, lang string, offset, limit int) ([]domain.Hadith, error) {
	f.asked = append(f.asked, offset)
	return []domain.Hadith{}, nil
}
func (f *fakeHadithRepo) CountPublished() (int, error) { return f.published, nil }
func (f *fakeHadithRepo) NthPublished(n int, lang string) (*domain.Hadith, error) {
	return &domain.Hadith{Number: n}, nil
}
func (f *fakeHadithRepo) Search(q, lang string, limit int) ([]domain.Hadith, error) {
	return []domain.Hadith{}, nil
}

func TestHadithOfTheDay(t *testing.T) {
	repo := &fakeHadithRepo{published: 40}
	svc := NewHadithService(repo)
	day := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)

	h, _ := svc.Today(day, "en")
	same, _ := svc.Today(day.Add(13*time.Hour), "en") // 23:00, the same day
	next, _ := svc.Today(day.Add(24*time.Hour), "en")
	if h.Number != 0 || same.Number != 0 || next.Number != 1 {
		t.Fatalf("one hadith per day: %d %d %d", h.Number, same.Number, next.Number)
	}
	later, _ := svc.Today(day.Add(41*24*time.Hour), "en")
	if later.Number != 1 {
		t.Fatalf("wraps around the collection: %d", later.Number)
	}
	before, _ := svc.Today(day.Add(-24*time.Hour), "en")
	if before.Number != 39 {
		t.Fatalf("dates before the epoch wrap too: %d", before.Number)
	}

	repo.published = 0
	if h, err := svc.Today(day, "en"); h != nil || err != nil {
		t.Fatal("nothing published: no hadith, no error")
	}
}

func TestHiddenCollectionsAreNotServed(t *testing.T) {
	repo := &fakeHadithRepo{collections: map[string]*domain.HadithCollection{
		"draft":  {Slug: "draft"},
		"nawawi": {Slug: "nawawi", Published: true},
	}}
	svc := NewHadithService(repo)
	if _, _, err := svc.Collection("draft", "en", 1); status(err) != 404 {
		t.Fatalf("unpublished: want 404, got %v", err)
	}
	if _, _, err := svc.Collection("nope", "en", 1); status(err) != 404 {
		t.Fatalf("unknown: want 404, got %v", err)
	}
	if _, _, err := svc.Collection("nawawi", "en", 3); err != nil {
		t.Fatal(err)
	}
	if repo.asked[0] != 2*HadithPageSize {
		t.Fatalf("page 3 starts at %d", repo.asked[0])
	}
}

func TestHadithSearchBounds(t *testing.T) {
	svc := NewHadithService(&fakeHadithRepo{})
	if _, err := svc.Search(" a ", "en"); status(err) != 400 {
		t.Fatalf("too short: %v", err)
	}
	if _, err := svc.Search("نية", "ar"); err != nil {
		t.Fatal(err)
	}
}
