package app

import (
	"encoding/json"
	"io"
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"
)

func TestAssetLinks(t *testing.T) {
	app := fiber.New()
	serveAssetLinks(app, []string{" aa:bb ", "", "CC:DD"})

	resp, err := app.Test(httptest.NewRequest("GET", "/.well-known/assetlinks.json", nil))
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != 200 {
		t.Fatalf("status %d", resp.StatusCode)
	}
	raw, _ := io.ReadAll(resp.Body)
	var got []struct {
		Relation []string `json:"relation"`
		Target   struct {
			Namespace    string   `json:"namespace"`
			PackageName  string   `json:"package_name"`
			Fingerprints []string `json:"sha256_cert_fingerprints"`
		} `json:"target"`
	}
	if err := json.Unmarshal(raw, &got); err != nil {
		t.Fatalf("%v: %s", err, raw)
	}
	if len(got) != 1 || got[0].Target.PackageName != "app.rahla" || got[0].Target.Namespace != "android_app" {
		t.Fatalf("unexpected body %s", raw)
	}
	if fp := got[0].Target.Fingerprints; len(fp) != 2 || fp[0] != "AA:BB" || fp[1] != "CC:DD" {
		t.Fatalf("fingerprints %v", fp)
	}
}

func TestAssetLinksOffWithoutFingerprints(t *testing.T) {
	app := fiber.New()
	serveAssetLinks(app, []string{""})
	resp, err := app.Test(httptest.NewRequest("GET", "/.well-known/assetlinks.json", nil))
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != 404 {
		t.Fatalf("status %d, want 404", resp.StatusCode)
	}
}
