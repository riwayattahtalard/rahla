package domain

import "time"

// MetaOccurredAt: in an event's metadata, when the user really did it. The
// app sends what was done offline later (its outbox); XP, streaks and the
// activity log count it on that day, not on the day it reached us.
const MetaOccurredAt = "occurred_at"

// MaxBackdate: how far back an action sent later may be dated.
const MaxBackdate = 14 * 24 * time.Hour

// ClampOccurredAt keeps t between now-MaxBackdate and now (zero → now).
func ClampOccurredAt(t, now time.Time) time.Time {
	switch {
	case t.IsZero() || t.After(now):
		return now
	case t.Before(now.Add(-MaxBackdate)):
		return now.Add(-MaxBackdate)
	}
	return t
}

// OccurredAt reads MetaOccurredAt (a time.Time or an RFC 3339 string) from an
// event's metadata, clamped; now when it is absent or unreadable.
func OccurredAt(meta map[string]interface{}, now time.Time) time.Time {
	var t time.Time
	switch v := meta[MetaOccurredAt].(type) {
	case time.Time:
		t = v
	case string:
		t, _ = time.Parse(time.RFC3339, v)
	}
	return ClampOccurredAt(t, now)
}
