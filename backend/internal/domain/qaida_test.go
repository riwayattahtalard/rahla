package domain

import (
	"strings"
	"testing"
)

func TestQaidaCurriculumShape(t *testing.T) {
	units := QaidaCurriculum()
	keys := map[string]bool{}
	order := 0
	for _, u := range units {
		if u.Sticker == "" || len(u.Lessons) == 0 {
			t.Fatalf("unit %s has no sticker or lessons", u.Key)
		}
		for _, l := range u.Lessons {
			order++
			if l.Order != order {
				t.Fatalf("%s: order %d, want %d", l.Key, l.Order, order)
			}
			if keys[l.Key] {
				t.Fatalf("duplicate lesson key %s", l.Key)
			}
			keys[l.Key] = true
			if len(l.Key) > 40 || l.Unit != u.Key {
				t.Fatalf("bad key/unit on %+v", l.Key)
			}
			if len(l.Items) < 3 {
				t.Fatalf("%s: %d items, a pick needs at least 3", l.Key, len(l.Items))
			}
			if l.Activities[0] != ActivityDiscover {
				t.Fatalf("%s must start by discovering", l.Key)
			}
			for _, it := range l.Items {
				if it.Text == "" || it.Say == "" || it.Latin == "" {
					t.Fatalf("%s: incomplete item %+v", l.Key, it)
				}
			}
		}
	}
	if units[0].Key != "letters" || units[len(units)-1].Key != "words" {
		t.Fatal("course must start with letters and end with words")
	}
}

func TestQaidaLettersCoverTheAlphabetWithRecordings(t *testing.T) {
	seen := map[int]bool{}
	for _, l := range QaidaCurriculum()[0].Lessons {
		for _, it := range l.Items {
			seen[it.Letter] = true
			if !strings.HasPrefix(it.Audio, "/static/audio/alphabet/") {
				t.Fatalf("letter %s has no recording", it.Text)
			}
		}
	}
	if len(seen) != 28 {
		t.Fatalf("letters unit covers %d letters, want 28", len(seen))
	}
}

func TestLetterFormsRespectNonJoiningLetters(t *testing.T) {
	if got := len(letterForms(2)); got != 4 { // ب joins: 4 shapes
		t.Fatalf("ب has %d forms, want 4", got)
	}
	for _, n := range []int{1, 8, 9, 10, 11, 27} { // ا د ذ ر ز و
		forms := letterForms(n)
		if len(forms) != 2 || forms[1].Text != tatweel+qaidaLetters[n-1].char {
			t.Fatalf("%s: forms %+v, want isolated + final", qaidaLetters[n-1].char, forms)
		}
	}
}

func TestSyllablesCarryTheRightMarks(t *testing.T) {
	cases := []struct {
		item        QaidaItem
		text, latin string
	}{
		{syllable(2, fatha, "a"), "بَ", "ba"},
		{syllable(2, kasra, "i"), "بِ", "bi"},
		{syllable(2, damma, "u"), "بُ", "bu"},
		{syllable(1, kasra, "i"), "إِ", "i"}, // alif carries its vowel on a hamza
		{sukunPair(2), "أَبْ", "ab"},
		{madd(2)[1], "بِي", "bii"},
		{madd(1)[0], "آ", "aa"},
	}
	for _, c := range cases {
		if c.item.Text != c.text || c.item.Latin != c.latin {
			t.Errorf("got %q/%q, want %q/%q", c.item.Text, c.item.Latin, c.text, c.latin)
		}
	}
}

func TestStarsFor(t *testing.T) {
	for mistakes, want := range map[int]int{0: 3, 1: 2, 2: 2, 3: 1, 20: 1, -1: 3} {
		if got := StarsFor(mistakes); got != want {
			t.Errorf("StarsFor(%d) = %d, want %d", mistakes, got, want)
		}
	}
}
