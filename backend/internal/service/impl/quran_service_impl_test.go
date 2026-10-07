package impl

import (
	"testing"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

// notesRepo records SetNote calls; the other repository methods are unused here.
type notesRepo struct {
	domain.QuranRepository
	saved  []string
	exists bool
}

func (r *notesRepo) SetNote(_ string, _, _ int, note string) (bool, error) {
	r.saved = append(r.saved, note)
	return r.exists, nil
}

func TestSetNote(t *testing.T) {
	repo := &notesRepo{exists: true}
	svc := &quranService{repo: repo}

	if err := svc.SetNote("u", 2, 255, "  Ayat al-Kursi  "); err != nil {
		t.Fatal(err)
	}
	if err := svc.SetNote("u", 2, 255, " "); err != nil { // deletes
		t.Fatal(err)
	}
	if got := repo.saved; len(got) != 2 || got[0] != "Ayat al-Kursi" || got[1] != "" {
		t.Errorf("saved notes = %q, want trimmed note then deletion", got)
	}

	for _, bad := range [][2]int{{0, 1}, {115, 1}, {2, 0}} {
		err := svc.SetNote("u", bad[0], bad[1], "x")
		if e, ok := apperror.As(err); !ok || e.Code != "VALIDATION_ERROR" {
			t.Errorf("SetNote(%d:%d) = %v, want a validation error", bad[0], bad[1], err)
		}
	}
	if len(repo.saved) != 2 {
		t.Error("invalid verses must not reach the repository")
	}

	repo.exists = false
	if e, ok := apperror.As(svc.SetNote("u", 2, 999, "x")); !ok || e.Status != 404 {
		t.Errorf("a verse that doesn't exist is not found, got %v", e)
	}
}
