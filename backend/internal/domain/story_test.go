package domain

import "testing"

func TestStoryLang(t *testing.T) {
	for in, want := range map[string]string{"ar": "ar", "fr": "fr", "en": "en", "ur": "en", "": "en"} {
		if got := StoryLang(in); got != want {
			t.Errorf("StoryLang(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestStoryTextFallsBack(t *testing.T) {
	if got := StoryText("fr", "عربي", "English", "Français"); got != "Français" {
		t.Fatalf("fr: %q", got)
	}
	if got := StoryText("fr", "عربي", "English", " "); got != "English" {
		t.Fatalf("missing fr must fall back to English, got %q", got)
	}
	if got := StoryText("en", "عربي", "", ""); got != "عربي" {
		t.Fatalf("missing en must fall back to Arabic, got %q", got)
	}
}

func TestChapterLocalize(t *testing.T) {
	surah, from, to := 12, 4, 6
	c := ProphetChapter{
		ID: 1, TitleAr: "الرؤيا", TitleEn: "The dream", BodyAr: "نص", BodyEn: "Text",
		SurahNumber: &surah, AyahStart: &from, AyahEnd: &to,
		AudioURLAr: "/uploads/stories/a.mp3", AudioURLFr: "/uploads/stories/f.mp3",
	}
	ar := c.Localize("ar", "/static/p.jpg")
	if ar.AudioURL != "/uploads/stories/a.mp3" || ar.ImageURL != "/static/p.jpg" || ar.SurahNumber != 12 || ar.AyahEnd != 6 {
		t.Fatalf("ar: %+v", ar)
	}
	// No French text: the English text is shown, so the French recording must not play over it.
	fr := c.Localize("fr", "/static/p.jpg")
	if fr.Body != "Text" || fr.AudioURL != "" {
		t.Fatalf("fr fallback: body %q audio %q", fr.Body, fr.AudioURL)
	}
	c.ImageURL = "/uploads/stories/own.jpg"
	if got := c.Localize("en", "/static/p.jpg").ImageURL; got != "/uploads/stories/own.jpg" {
		t.Fatalf("own image must win, got %q", got)
	}
	c.SurahNumber = nil
	if got := c.Localize("en", ""); got.SurahNumber != 0 || got.Ayahs == nil {
		t.Fatalf("no passage: %+v", got)
	}
}

func TestProphetLessonsNeverNil(t *testing.T) {
	if l := (Prophet{}).Lessons("fr"); l == nil || len(l) != 0 {
		t.Fatalf("lessons: %#v", l)
	}
	p := Prophet{LessonsEn: []string{"a"}}
	if l := p.Lessons("fr"); len(l) != 1 || l[0] != "a" {
		t.Fatalf("fr falls back to en: %#v", l)
	}
}
