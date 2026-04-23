package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io/ioutil"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"

	_ "github.com/lib/pq"
)

type Timing struct {
	TimestampFrom int             `json:"timestamp_from"`
	TimestampTo   int             `json:"timestamp_to"`
	VerseKey      string          `json:"verse_key"`
	Segments      json.RawMessage `json:"segments"`
}

type AudioFileWrapper struct {
	AudioFile struct {
		Timestamps []Timing `json:"timestamps"`
	} `json:"audio_file"`
}

var ReciterMap = map[int]int{
	1: 7, // Mishary Rashid Alafasy
	2: 6, // Mahmoud Khalil Al-Husary
	3: 1, // AbdulBaset AbdulSamad
	4: 3, // Abdur-Rahman as-Sudais
}

func main() {
	dbURL := os.Getenv("DB_URL")
	if dbURL == "" {
		dbURL = "postgres://quarn_user:quarn_pass@db:5432/quarn_db?sslmode=disable"
	}
	fmt.Printf("Using DB_URL: %s\n", dbURL)

	db, err := sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	for ourID, apiID := range ReciterMap {
		fmt.Printf("\n--- Syncing Reciter ID %d (API ID %d) ---\n", ourID, apiID)
		for surah := 1; surah <= 114; surah++ {
			fmt.Printf("Fetching Surah %d...\n", surah)
			url := fmt.Sprintf("https://api.quran.com/api/v4/chapter_recitations/%d/%d?segments=true", apiID, surah)
			
			resp, err := http.Get(url)
			if err != nil {
				fmt.Printf("Error fetching Surah %d: %v\n", surah, err)
				continue
			}
			defer resp.Body.Close()

			body, _ := ioutil.ReadAll(resp.Body)
			var apiResp AudioFileWrapper
			if err := json.Unmarshal(body, &apiResp); err != nil {
				fmt.Printf("Error unmarshaling Surah %d: %v\n", surah, err)
				continue
			}

			if len(apiResp.AudioFile.Timestamps) == 0 {
				continue
			}

			for _, t := range apiResp.AudioFile.Timestamps {
				parts := strings.Split(t.VerseKey, ":")
				ayahNumStr := parts[1]
				ayahNum, _ := strconv.Atoi(ayahNumStr)

				var ayahID int
				err := db.QueryRow("SELECT id FROM ayahs WHERE surah_number = $1 AND number_in_surah = $2", surah, ayahNum).Scan(&ayahID)
				if err != nil {
					fmt.Printf("Ayah Not Found: Surah %d, Ayah %d\n", surah, ayahNum)
					continue
				}

				tag, err := db.Exec(`
					INSERT INTO ayah_audio_sync (ayah_id, reciter_id, timestamp_start, timestamp_end, word_timings)
					VALUES ($1, $2, $3, $4, $5)
					ON CONFLICT (ayah_id, reciter_id) DO UPDATE SET
						timestamp_start = EXCLUDED.timestamp_start,
						timestamp_end = EXCLUDED.timestamp_end,
						word_timings = EXCLUDED.word_timings
				`, ayahID, ourID, t.TimestampFrom, t.TimestampTo, t.Segments)
				
				if err != nil {
					fmt.Printf("DB Error [Ayah:%d, Reciter:%d]: %v\n", ayahID, ourID, err)
				} else {
					affected, _ := tag.RowsAffected()
					if affected > 0 {
						fmt.Printf("Saved Ayah %d for Reciter %d\n", ayahID, ourID)
					}
				}
			}
			fmt.Printf("Surah %d Synced.\n", surah)
		}
	}
	var finalCount int
	db.QueryRow("SELECT count(*) FROM ayah_audio_sync").Scan(&finalCount)
	fmt.Printf("\nTotal Sync Records in DB: %d\n", finalCount)
	fmt.Println("Initial sync complete.")
}
