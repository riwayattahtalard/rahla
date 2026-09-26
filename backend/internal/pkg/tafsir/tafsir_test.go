package tafsir

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

func TestCleanHTML(t *testing.T) {
	in := `<h2 class="title">The Virtue</h2><p>Imam Ahmad recorded&nbsp;that&#8230;</p><p>Second <b>para</b>.<br/>Line</p>`
	got := CleanHTML(in)
	want := "The Virtue\n\nImam Ahmad recorded that…\n\nSecond para.\n\nLine"
	if got != want {
		t.Fatalf("CleanHTML:\n got %q\nwant %q", got, want)
	}
}

func TestFetchPicksTafsirByLanguageAndCaches(t *testing.T) {
	var calls atomic.Int32
	var lastPath atomic.Value
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		lastPath.Store(r.URL.Path)
		w.Write([]byte(`{"tafsir":{"text":"<p>قل -أيها الرسول-</p>","resource_name":"المیسر"}}`))
	}))
	defer srv.Close()

	c := NewClient()
	c.BaseURL = srv.URL

	r, err := c.Fetch(context.Background(), 112, 1, "ar")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasSuffix(lastPath.Load().(string), "/tafsirs/16/by_ayah/112:1") || r.Lang != "ar" || r.Text != "قل -أيها الرسول-" {
		t.Fatalf("unexpected result %+v from %v", r, lastPath.Load())
	}
	if _, err := c.Fetch(context.Background(), 112, 1, "ar"); err != nil || calls.Load() != 1 {
		t.Fatalf("second fetch should hit the cache, calls=%d err=%v", calls.Load(), err)
	}
	if _, err := c.Fetch(context.Background(), 112, 1, "fr"); err != nil || !strings.Contains(lastPath.Load().(string), "/tafsirs/169/") {
		t.Fatalf("french should use Ibn Kathir (169), path=%v err=%v", lastPath.Load(), err)
	}
}

func TestFetchErrors(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.Contains(r.URL.Path, "1:1") {
			w.Write([]byte(`{"tafsir":{"text":"","resource_name":"x"}}`))
			return
		}
		http.Error(w, "nope", http.StatusNotFound)
	}))
	defer srv.Close()
	c := NewClient()
	c.BaseURL = srv.URL
	if _, err := c.Fetch(context.Background(), 1, 1, "en"); err == nil {
		t.Fatal("empty tafsir should be an error")
	}
	if _, err := c.Fetch(context.Background(), 2, 2, "en"); err == nil {
		t.Fatal("HTTP 404 should be an error")
	}
}
