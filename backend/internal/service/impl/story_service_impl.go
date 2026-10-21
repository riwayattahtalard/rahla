package impl

import (
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type storyService struct {
	repo domain.StoryRepository
}

func NewStoryService(repo domain.StoryRepository) service.StoryService {
	return &storyService{repo: repo}
}

// ── Readers ──────────────────────────────────────────────────────────────────

func (s *storyService) List(lang string) ([]domain.StorySummary, error) {
	lang = domain.StoryLang(lang)
	prophets, err := s.repo.ListProphets(true)
	if err != nil {
		return nil, err
	}
	out := make([]domain.StorySummary, len(prophets))
	for i, p := range prophets {
		out[i] = p.Summary(lang)
	}
	return out, nil
}

func (s *storyService) Get(slug, lang string, reciterID int) (*domain.Story, error) {
	lang = domain.StoryLang(lang)
	if reciterID <= 0 {
		reciterID = 1
	}
	p, err := s.repo.GetProphetBySlug(slug)
	if err != nil {
		return nil, err
	}
	if p == nil || !p.IsPublished {
		return nil, apperror.NotFound("story not found")
	}
	chapters, err := s.repo.Chapters(p.ID)
	if err != nil {
		return nil, err
	}
	story := &domain.Story{
		StorySummary: p.Summary(lang),
		Summary:      domain.StoryText(lang, p.SummaryAr, p.SummaryEn, p.SummaryFr),
		Lessons:      p.Lessons(lang),
		Chapters:     make([]domain.StoryChapter, len(chapters)),
	}
	story.ChapterCount = len(chapters)
	for i, c := range chapters {
		ch := c.Localize(lang, p.ImageURL)
		if ch.SurahNumber > 0 {
			ayahs, err := s.repo.Passage(ch.SurahNumber, ch.AyahStart, ch.AyahEnd, lang, reciterID)
			if err != nil {
				return nil, err
			}
			if lang == "ar" {
				// The verse itself is the Arabic text: no translation under it.
				for j := range ayahs {
					ayahs[j].Translation = ""
				}
			}
			ch.Ayahs = ayahs
		}
		story.Chapters[i] = ch
	}
	return story, nil
}

// ── Admin ────────────────────────────────────────────────────────────────────

func (s *storyService) AdminList() ([]domain.Prophet, error) { return s.repo.ListProphets(false) }

func (s *storyService) AdminChapters(prophetID int) ([]domain.ProphetChapter, error) {
	p, err := s.repo.GetProphet(prophetID)
	if err != nil {
		return nil, err
	}
	if p == nil {
		return nil, apperror.NotFound("story not found")
	}
	return s.repo.Chapters(prophetID)
}

var storySlugPattern = regexp.MustCompile(`^[a-z0-9-]{2,40}$`)

// validMediaURL accepts a file served by this API (/static/…, /uploads/…) or
// an https URL. Anything else (javascript:, data:, paths with ..) is refused.
func validMediaURL(u string) bool {
	if u == "" {
		return true
	}
	if strings.Contains(u, "..") || strings.ContainsAny(u, " \"'<>\\") {
		return false
	}
	return strings.HasPrefix(u, "/static/") || strings.HasPrefix(u, "/uploads/") || strings.HasPrefix(u, "https://")
}

func tooLong(s string, max int) bool { return utf8.RuneCountInString(s) > max }

// cleanLessons trims each lesson and drops the empty ones.
func cleanLessons(in []string) []string {
	out := []string{}
	for _, l := range in {
		if l = strings.TrimSpace(l); l != "" {
			out = append(out, l)
		}
	}
	return out
}

func validateProphet(p *domain.Prophet) error {
	p.Slug = strings.ToLower(strings.TrimSpace(p.Slug))
	if !storySlugPattern.MatchString(p.Slug) {
		return apperror.Validation("slug must be 2-40 lower-case letters, digits or '-'")
	}
	for _, f := range []*string{&p.NameAr, &p.NameEn, &p.NameFr, &p.EpithetAr, &p.EpithetEn, &p.EpithetFr,
		&p.SummaryAr, &p.SummaryEn, &p.SummaryFr, &p.ImageURL} {
		*f = strings.TrimSpace(*f)
	}
	if p.NameAr == "" {
		return apperror.Validation("the Arabic name is required")
	}
	for _, n := range []string{p.NameAr, p.NameEn, p.NameFr} {
		if tooLong(n, domain.MaxStoryNameLength) {
			return apperror.Validation(fmt.Sprintf("names are limited to %d characters", domain.MaxStoryNameLength))
		}
	}
	for _, e := range []string{p.EpithetAr, p.EpithetEn, p.EpithetFr} {
		if tooLong(e, domain.MaxStoryTitleLength) {
			return apperror.Validation(fmt.Sprintf("epithets are limited to %d characters", domain.MaxStoryTitleLength))
		}
	}
	p.LessonsAr, p.LessonsEn, p.LessonsFr = cleanLessons(p.LessonsAr), cleanLessons(p.LessonsEn), cleanLessons(p.LessonsFr)
	for _, l := range [][]string{p.LessonsAr, p.LessonsEn, p.LessonsFr} {
		if len(l) > domain.MaxStoryLessons {
			return apperror.Validation(fmt.Sprintf("at most %d lessons per language", domain.MaxStoryLessons))
		}
	}
	if !validMediaURL(p.ImageURL) {
		return apperror.Validation("image_url must be an uploaded file or an https URL")
	}
	return nil
}

func (s *storyService) validateChapter(c *domain.ProphetChapter) error {
	if c.ProphetID <= 0 {
		return apperror.Validation("prophet_id is required")
	}
	for _, f := range []*string{&c.TitleAr, &c.TitleEn, &c.TitleFr, &c.BodyAr, &c.BodyEn, &c.BodyFr,
		&c.ImageURL, &c.AudioURLAr, &c.AudioURLEn, &c.AudioURLFr} {
		*f = strings.TrimSpace(*f)
	}
	if c.TitleAr == "" {
		return apperror.Validation("the Arabic title is required")
	}
	for _, t := range []string{c.TitleAr, c.TitleEn, c.TitleFr} {
		if tooLong(t, domain.MaxStoryTitleLength) {
			return apperror.Validation(fmt.Sprintf("titles are limited to %d characters", domain.MaxStoryTitleLength))
		}
	}
	for _, u := range []string{c.ImageURL, c.AudioURLAr, c.AudioURLEn, c.AudioURLFr} {
		if !validMediaURL(u) {
			return apperror.Validation("media URLs must be uploaded files or https URLs")
		}
	}
	// The passage is optional, but a surah needs a valid range inside it.
	if c.SurahNumber == nil || *c.SurahNumber == 0 {
		c.SurahNumber, c.AyahStart, c.AyahEnd = nil, nil, nil
		return nil
	}
	if c.AyahStart == nil || c.AyahEnd == nil || *c.AyahStart < 1 || *c.AyahEnd < *c.AyahStart {
		return apperror.Validation("ayah range is invalid")
	}
	if *c.AyahEnd-*c.AyahStart+1 > domain.MaxStoryPassageAyahs {
		return apperror.Validation(fmt.Sprintf("a passage is limited to %d ayahs", domain.MaxStoryPassageAyahs))
	}
	count, err := s.repo.SurahAyahCount(*c.SurahNumber)
	if err != nil {
		return err
	}
	if count == 0 {
		return apperror.Validation(fmt.Sprintf("surah %d does not exist", *c.SurahNumber))
	}
	if *c.AyahEnd > count {
		return apperror.Validation(fmt.Sprintf("surah %d only has %d ayahs", *c.SurahNumber, count))
	}
	return nil
}

func (s *storyService) CreateProphet(p *domain.Prophet) error {
	if err := validateProphet(p); err != nil {
		return err
	}
	return s.repo.CreateProphet(p)
}

func (s *storyService) UpdateProphet(p *domain.Prophet) error {
	if err := validateProphet(p); err != nil {
		return err
	}
	return s.repo.UpdateProphet(p)
}

func (s *storyService) DeleteProphet(id int) error { return s.repo.DeleteProphet(id) }

func (s *storyService) CreateChapter(c *domain.ProphetChapter) error {
	if err := s.validateChapter(c); err != nil {
		return err
	}
	return s.repo.CreateChapter(c)
}

func (s *storyService) UpdateChapter(c *domain.ProphetChapter) error {
	if err := s.validateChapter(c); err != nil {
		return err
	}
	return s.repo.UpdateChapter(c)
}

func (s *storyService) DeleteChapter(id int) error { return s.repo.DeleteChapter(id) }
