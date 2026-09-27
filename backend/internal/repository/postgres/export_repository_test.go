package postgres

import (
	"os"
	"regexp"
	"strings"
	"testing"
)

// Every migration table with a user column must be covered by the export
// (GDPR right of access): adding a user table without exporting it fails here.
func TestExportCoversUserTables(t *testing.T) {
	exported := strings.Builder{}
	for _, q := range exportQueries {
		exported.WriteString(q + "\n")
	}
	all := exported.String()

	files, _ := os.ReadDir("../../../migrations")
	checked := 0
	create := regexp.MustCompile(`(?is)CREATE TABLE IF NOT EXISTS (\w+) \((.*?)\n\);`)
	for _, f := range files {
		if !strings.HasSuffix(f.Name(), ".sql") {
			continue
		}
		body, err := os.ReadFile("../../../migrations/" + f.Name())
		if err != nil {
			t.Fatal(err)
		}
		for _, m := range create.FindAllStringSubmatch(string(body), -1) {
			table, cols := m[1], m[2]
			if !regexp.MustCompile(`\b(user_id|parent_id|owner_id|assigned_by|kid_id|plan_id)\b`).MatchString(cols) {
				continue
			}
			checked++
			if !regexp.MustCompile(`\b` + table + `\b`).MatchString(all) {
				t.Errorf("table %s (%s) holds user data but is not in the export", table, f.Name())
			}
		}
	}
	if checked < 10 {
		t.Fatalf("only %d user tables found in migrations: the scan is broken", checked)
	}
}
