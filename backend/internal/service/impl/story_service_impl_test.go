package impl

import (
	"testing"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type fakeStoryRepo struct {
	domain.StoryRepository
	prophets map[string]*domain.Prophet
	chapters []domain.ProphetChapter
	passage  []domain.StoryAyah
	ayahs    map[int]int // surah → ayah count
	created  *domain.ProphetChapter
	lang     string
}

func (f *fakeStoryRepo) GetProphetBySlug(slug string) (*domain.Prophet, error) {
	return f.prophets[slug], nil
}
func (f *fakeStoryRepo) Chapters(int) ([]domain.ProphetChapter, error) { return f.chapters, nil }
func (f *fakeStoryRepo) Passage(_, _, _ int, lang string, _ int) ([]domain.StoryAyah, error) {
	f.lang = lang
	out := make([]domain.StoryAyah, len(f.passage))
	copy(out, f.passage)
	return out, nil
}
func (f *fakeStoryRepo) SurahAyahCount(s int) (int, error) { return f.ayahs[s], nil }
func (f *fakeStoryRepo) CreateChapter(c *domain.ProphetChapter) error {
	f.created = c
	return nil
}

func storyFixture() *fakeStoryRepo {
	return &fakeStoryRepo{
		prophets: map[string]*domain.Prophet{
			"yusuf": {ID: 1, Slug: "yusuf", NameAr: "يوسف", NameEn: "Yusuf", ImageURL: "/static/y.jpg", IsPublished: true},
			"draft": {ID: 2, Slug: "draft", NameAr: "مسودة", IsPublished: false},
		},
		chapters: []domain.ProphetChapter{
			{ID: 10, TitleAr: "الرؤيا", TitleEn: "The dream", SurahNumber: intp(12), AyahStart: intp(4), AyahEnd: intp(5)},
			{ID: 11, TitleAr: "بلا آيات", TitleEn: "No passage"},
		},
		passage: []domain.StoryAyah{{NumberInSurah: 4, TextAr: "إِذْ قَالَ", Translation: "When Joseph said"}},
		ayahs:   map[int]int{12: 111},
	}
}

func TestStoryGet(t *testing.T) {
	repo := storyFixture()
	s := NewStoryService(repo)

	story, err := s.Get("yusuf", "en", 0)
	if err != nil {
		t.Fatal(err)
	}
	if story.Name != "Yusuf" || story.ChapterCount != 2 || len(story.Chapters[0].Ayahs) != 1 || len(story.Chapters[1].Ayahs) != 0 {
		t.Fatalf("story: %+v", story)
	}
	if story.Chapters[0].Ayahs[0].Translation == "" || story.Chapters[1].ImageURL != "/static/y.jpg" {
		t.Fatalf("chapters: %+v", story.Chapters)
	}

	// In Arabic the verse is the text: no (English fallback) translation under it.
	story, err = s.Get("yusuf", "ar", 1)
	if err != nil {
		t.Fatal(err)
	}
	if story.Name != "يوسف" || story.Chapters[0].Ayahs[0].Translation != "" {
		t.Fatalf("ar: %+v", story.Chapters[0].Ayahs)
	}
	if repo.passage[0].Translation == "" {
		t.Fatal("Get must not modify the repository's data")
	}

	for _, slug := range []string{"draft", "missing"} {
		if _, err := s.Get(slug, "en", 1); !isStatus(err, 404) {
			t.Fatalf("%s: want 404, got %v", slug, err)
		}
	}
}

func isStatus(err error, status int) bool {
	ae, ok := apperror.As(err)
	return ok && ae.Status == status
}

func TestStoryChapterValidation(t *testing.T) {
	repo := storyFixture()
	s := NewStoryService(repo)
	base := func() domain.ProphetChapter {
		return domain.ProphetChapter{ProphetID: 1, TitleAr: " الرؤيا ", SurahNumber: intp(12), AyahStart: intp(4), AyahEnd: intp(6)}
	}

	c := base()
	if err := s.CreateChapter(&c); err != nil {
		t.Fatal(err)
	}
	if repo.created.TitleAr != "الرؤيا" {
		t.Fatalf("title not trimmed: %q", repo.created.TitleAr)
	}

	bad := map[string]func(*domain.ProphetChapter){
		"no arabic title":  func(c *domain.ProphetChapter) { c.TitleAr = "" },
		"no prophet":       func(c *domain.ProphetChapter) { c.ProphetID = 0 },
		"past surah end":   func(c *domain.ProphetChapter) { c.AyahEnd = intp(112) },
		"reversed range":   func(c *domain.ProphetChapter) { c.AyahStart, c.AyahEnd = intp(6), intp(4) },
		"unknown surah":    func(c *domain.ProphetChapter) { c.SurahNumber = intp(115) },
		"too long passage": func(c *domain.ProphetChapter) { c.AyahStart, c.AyahEnd = intp(1), intp(41) },
		"javascript audio": func(c *domain.ProphetChapter) { c.AudioURLEn = "javascript:alert(1)" },
		"path traversal":   func(c *domain.ProphetChapter) { c.ImageURL = "/uploads/../.env" },
		"plain http image": func(c *domain.ProphetChapter) { c.ImageURL = "http://example.com/a.jpg" },
	}
	for name, mutate := range bad {
		c := base()
		mutate(&c)
		if err := s.CreateChapter(&c); !isStatus(err, 400) {
			t.Errorf("%s: want 400, got %v", name, err)
		}
	}

	// Surah 0 means "no passage": the range is cleared, not rejected.
	c = base()
	c.SurahNumber = intp(0)
	if err := s.CreateChapter(&c); err != nil || repo.created.AyahStart != nil {
		t.Fatalf("no passage: err %v, %+v", err, repo.created)
	}
}

func TestStoryProphetValidation(t *testing.T) {
	ok := domain.Prophet{Slug: " Yusuf ", NameAr: "يوسف", LessonsEn: []string{" a ", "", "b"}, ImageURL: "/static/images/prophets/yusuf.jpg"}
	if err := validateProphet(&ok); err != nil {
		t.Fatal(err)
	}
	if ok.Slug != "yusuf" || len(ok.LessonsEn) != 2 || ok.LessonsEn[0] != "a" {
		t.Fatalf("not normalised: %+v", ok)
	}
	for name, p := range map[string]domain.Prophet{
		"bad slug":     {Slug: "a b", NameAr: "x"},
		"no name":      {Slug: "x1"},
		"data image":   {Slug: "x1", NameAr: "x", ImageURL: "data:image/png;base64,AAA"},
		"many lessons": {Slug: "x1", NameAr: "x", LessonsAr: make11()},
	} {
		if err := validateProphet(&p); !isStatus(err, 400) {
			t.Errorf("%s: want 400, got %v", name, err)
		}
	}
}

func make11() []string {
	out := make([]string, 11)
	for i := range out {
		out[i] = "x"
	}
	return out
}
