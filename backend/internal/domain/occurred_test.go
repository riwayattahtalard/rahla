package domain

import (
	"testing"
	"time"
)

func TestOccurredAt(t *testing.T) {
	now := time.Date(2026, 12, 23, 10, 0, 0, 0, time.UTC)
	monday := time.Date(2026, 12, 21, 7, 30, 0, 0, time.UTC)
	cases := []struct {
		name string
		meta map[string]interface{}
		want time.Time
	}{
		{"absent", nil, now},
		{"string", map[string]interface{}{MetaOccurredAt: monday.Format(time.RFC3339)}, monday},
		{"time", map[string]interface{}{MetaOccurredAt: monday}, monday},
		{"garbage", map[string]interface{}{MetaOccurredAt: "yesterday"}, now},
		{"future", map[string]interface{}{MetaOccurredAt: now.Add(time.Hour)}, now},
		{"too old", map[string]interface{}{MetaOccurredAt: now.AddDate(0, -2, 0)}, now.Add(-MaxBackdate)},
	}
	for _, c := range cases {
		if got := OccurredAt(c.meta, now); !got.Equal(c.want) {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}
