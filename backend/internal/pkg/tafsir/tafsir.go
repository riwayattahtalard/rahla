// Package tafsir fetches established Quran commentary (tafsir) from the
// Quran.com API — the same source the app already uses for translations.
package tafsir

import (
	"context"
	"encoding/json"
	"fmt"
	"html"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Commentaries per app language. Quran.com has no French tafsir, so French
// falls back to the English abridged Ibn Kathir.
var byLang = map[string]int{
	"ar": 16,  // Tafsir al-Muyassar
	"en": 169, // Ibn Kathir (Abridged)
	"fr": 169,
}

const defaultTafsir = 169
const maxCached = 2000

// Result is one ayah's commentary.
type Result struct {
	Text   string
	Source string
	Lang   string // language of Text ("ar" or "en")
}

type Client struct {
	BaseURL string
	HTTP    *http.Client

	mu    sync.Mutex
	cache map[string]Result
}

func NewClient() *Client {
	return &Client{
		BaseURL: "https://api.quran.com/api/v4",
		HTTP:    &http.Client{Timeout: 10 * time.Second},
		cache:   map[string]Result{},
	}
}

// Fetch returns the commentary of surah:ayah for the app language.
func (c *Client) Fetch(ctx context.Context, surah, ayah int, lang string) (Result, error) {
	id, ok := byLang[lang]
	if !ok {
		id = defaultTafsir
	}
	key := fmt.Sprintf("%d:%d:%d", id, surah, ayah)

	c.mu.Lock()
	if r, ok := c.cache[key]; ok {
		c.mu.Unlock()
		return r, nil
	}
	c.mu.Unlock()

	url := fmt.Sprintf("%s/tafsirs/%d/by_ayah/%d:%d", c.BaseURL, id, surah, ayah)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return Result{}, err
	}
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return Result{}, fmt.Errorf("tafsir request: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return Result{}, fmt.Errorf("tafsir request: status %d", resp.StatusCode)
	}

	var body struct {
		Tafsir struct {
			Text         string `json:"text"`
			ResourceName string `json:"resource_name"`
		} `json:"tafsir"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		return Result{}, fmt.Errorf("tafsir decode: %w", err)
	}
	text := CleanHTML(body.Tafsir.Text)
	if text == "" {
		return Result{}, fmt.Errorf("no tafsir for %d:%d", surah, ayah)
	}
	r := Result{Text: text, Source: body.Tafsir.ResourceName, Lang: "en"}
	if id == byLang["ar"] {
		r.Lang = "ar"
	}

	c.mu.Lock()
	if len(c.cache) >= maxCached {
		c.cache = map[string]Result{} // simple bound; commentary is cheap to refetch
	}
	c.cache[key] = r
	c.mu.Unlock()
	return r, nil
}

var (
	blockTags = regexp.MustCompile(`(?i)<\s*(br\s*/?|/p|/h[1-6]|/div|/li)\s*>`)
	anyTag    = regexp.MustCompile(`<[^>]+>`)
	blankRuns = regexp.MustCompile(`\n\s*\n+`)
	spaceRuns = regexp.MustCompile(`[ \t]+`)
)

// CleanHTML turns the API's HTML into plain paragraphs.
func CleanHTML(s string) string {
	s = blockTags.ReplaceAllString(s, "\n\n")
	s = anyTag.ReplaceAllString(s, "")
	s = html.UnescapeString(s)
	s = spaceRuns.ReplaceAllString(s, " ")
	s = blankRuns.ReplaceAllString(s, "\n\n")
	lines := strings.Split(s, "\n")
	for i, l := range lines {
		lines[i] = strings.TrimSpace(l)
	}
	return strings.TrimSpace(strings.Join(lines, "\n"))
}
