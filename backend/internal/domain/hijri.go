package domain

import "time"

// TabularHijri is the arithmetic Islamic calendar (civil epoch), the same as
// the app's fallback (mobile/src/prayer/hijri.js). It can differ from the
// sighted calendar by a day or two: only used to catch typos.
func TabularHijri(t time.Time) (year, month, day int) {
	y, m, d := t.Date()
	a := (14 - int(m)) / 12
	yy := y + 4800 - a
	mm := int(m) + 12*a - 3
	jd := d + (153*mm+2)/5 + 365*yy + yy/4 - yy/100 + yy/400 - 32045

	l := jd - 1948440 + 10632
	n := (l - 1) / 10631
	l = l - 10631*n + 354
	j := ((10985-l)/5316)*((50*l)/17719) + (l/5670)*((43*l)/15238)
	l = l - ((30-j)/15)*((17719*j)/50) - (j/16)*((15238*j)/43) + 29
	month = (24 * l) / 709
	day = l - (709*month)/24
	year = 30*n + j - 30
	return
}

// MonthStartPlausible: `on` is within 3 days of the tabular first day of
// hijri month/year (sighting differs by a day or two, a typo by much more).
func MonthStartPlausible(year, month int, on time.Time) bool {
	for delta := -3; delta <= 3; delta++ {
		y, m, d := TabularHijri(on.AddDate(0, 0, delta))
		if y == year && m == month && d == 1 {
			return true
		}
	}
	return false
}
