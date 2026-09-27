package impl

import (
	"testing"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

func TestKidsByUnitCountsChildrenWhoFinishedEachUnit(t *testing.T) {
	units := domain.QaidaCurriculum()
	letters := units[0].Lessons
	counts := map[string]int{
		letters[0].Key:              9, // started, not finished: doesn't count for the unit
		letters[len(letters)-1].Key: 4,
	}
	got := kidsByUnit(units, counts)
	if len(got) != len(units) || got[0].Label != "letters" || got[0].Count != 4 || got[1].Count != 0 {
		t.Fatalf("by unit: %+v", got)
	}
}
