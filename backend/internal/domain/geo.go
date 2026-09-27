package domain

import (
	"bytes"
	"compress/gzip"
	_ "embed"
	"encoding/json"
	"strings"
	"sync"
)

// Countries and their cities (with coordinates) for the location pickers
// (sign-up, Settings). Imported once from GeoNames (cities5000 +
// countryInfo, CC BY 4.0, https://www.geonames.org, 2026-09-27) and embedded
// in the binary: no third party at runtime. The coordinates let the phone
// compute prayer times for a picked city without the location permission
// (Android's geocoder refuses to work without it).
//
//go:embed geo_countries.json.gz
var geoData []byte

type Country struct {
	Name string `json:"name"`
	ISO2 string `json:"iso2"`
}

// City is stored compactly as [name, lat, lon] and served as an object.
type City struct {
	Name string  `json:"name"`
	Lat  float64 `json:"lat"`
	Lon  float64 `json:"lon"`
}

func (c *City) UnmarshalJSON(b []byte) error {
	var raw [3]json.RawMessage
	if err := json.Unmarshal(b, &raw); err != nil {
		return err
	}
	if err := json.Unmarshal(raw[0], &c.Name); err != nil {
		return err
	}
	if err := json.Unmarshal(raw[1], &c.Lat); err != nil {
		return err
	}
	return json.Unmarshal(raw[2], &c.Lon)
}

type geoCountry struct {
	Country
	Cities []City `json:"cities"`
}

var (
	geoOnce  sync.Once
	geoList  []geoCountry
	geoIndex map[string]int // lower-case name and ISO2 → index in geoList
)

func loadGeo() {
	zr, err := gzip.NewReader(bytes.NewReader(geoData))
	if err != nil {
		panic("geo data: " + err.Error()) // embedded at build time: can't fail in production
	}
	if err := json.NewDecoder(zr).Decode(&geoList); err != nil {
		panic("geo data: " + err.Error())
	}
	geoIndex = make(map[string]int, len(geoList)*2)
	for i, c := range geoList {
		geoIndex[strings.ToLower(c.Name)] = i
		geoIndex[strings.ToLower(c.ISO2)] = i
	}
}

// Countries returns every country, sorted by name.
func Countries() []Country {
	geoOnce.Do(loadGeo)
	out := make([]Country, len(geoList))
	for i, c := range geoList {
		out[i] = c.Country
	}
	return out
}

// CitiesOf returns the cities of a country given by name or ISO2 code (case
// insensitive), sorted by name; ok is false when the country is unknown.
func CitiesOf(country string) (cities []City, ok bool) {
	geoOnce.Do(loadGeo)
	i, ok := geoIndex[strings.ToLower(strings.TrimSpace(country))]
	if !ok {
		return nil, false
	}
	return geoList[i].Cities, true
}
