package domain

import (
	"strings"
	"testing"
)

func TestValidBookmark(t *testing.T) {
	for _, tc := range []struct {
		typ, id string
		ok      bool
	}{
		{"ayah", "2:255", true},
		{"ayah", "114:6", true},
		{"surah", "36", true},
		{"ayah", "36", false},
		{"surah", "2:255", false},
		{"ayah", "115:1", false},
		{"ayah", "2:0", false},
		{"ayah", "02:255", false},
		{"ayah", "2:255; DROP", false},
		{"page", "1", false},
	} {
		if got := ValidBookmark(tc.typ, tc.id); got != tc.ok {
			t.Errorf("ValidBookmark(%q, %q) = %v, want %v", tc.typ, tc.id, got, tc.ok)
		}
	}
}

func TestCleanNote(t *testing.T) {
	if got, ok := CleanNote("  keep this  \n"); got != "keep this" || !ok {
		t.Errorf("CleanNote trims: got %q, %v", got, ok)
	}
	if got, ok := CleanNote("   "); got != "" || !ok {
		t.Errorf("a blank note is a deletion: got %q, %v", got, ok)
	}
	long := strings.Repeat("ب", MaxNoteLength) // counted in characters, not bytes
	if _, ok := CleanNote(long); !ok {
		t.Error("a note of MaxNoteLength Arabic letters is accepted")
	}
	if _, ok := CleanNote(long + "x"); ok {
		t.Error("a longer note is refused")
	}
}
