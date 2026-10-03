package domain

import "testing"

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
