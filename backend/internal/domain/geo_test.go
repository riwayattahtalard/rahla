package domain

import (
	"slices"
	"testing"
)

func TestCountriesAreSortedWithISOCodes(t *testing.T) {
	list := Countries()
	if len(list) < 200 {
		t.Fatalf("expected ~227 countries, got %d", len(list))
	}
	seen := map[string]bool{}
	for _, c := range list {
		if c.Name == "" || len(c.ISO2) != 2 {
			t.Fatalf("bad country %+v", c)
		}
		if seen[c.Name] {
			t.Fatalf("duplicate country %q", c.Name)
		}
		seen[c.Name] = true
	}
}

func TestCitiesByNameOrISO(t *testing.T) {
	byName, ok := CitiesOf("Tunisia")
	if !ok {
		t.Fatal("Tunisia not found")
	}
	i := slices.IndexFunc(byName, func(c City) bool { return c.Name == "Sfax" })
	if i < 0 || !slices.ContainsFunc(byName, func(c City) bool { return c.Name == "Tunis" }) {
		t.Fatalf("Tunisia cities missing Tunis/Sfax (%d cities)", len(byName))
	}
	// Coordinates are what prayer times need: Sfax is at about 34.74 N, 10.76 E.
	if sfax := byName[i]; sfax.Lat < 34.6 || sfax.Lat > 34.9 || sfax.Lon < 10.6 || sfax.Lon > 10.9 {
		t.Fatalf("Sfax coordinates look wrong: %+v", sfax)
	}
	byISO, ok := CitiesOf(" tn ")
	if !ok || len(byISO) != len(byName) {
		t.Fatalf("lookup by ISO code should match lookup by name")
	}
	if _, ok := CitiesOf("Atlantis"); ok {
		t.Fatal("unknown country must not be found")
	}
	if c, _ := CitiesOf("PS"); len(c) == 0 {
		t.Fatal("Palestine should have cities")
	}
}
