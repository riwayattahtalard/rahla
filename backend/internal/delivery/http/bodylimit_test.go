package http

import (
	"bytes"
	"io"
	"mime/multipart"
	"net"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/gofiber/fiber/v2"
)

func TestBodySizeLimit(t *testing.T) {
	app := fiber.New(fiber.Config{
		BodyLimit: 1 << 10, StreamRequestBody: true, DisablePreParseMultipartForm: true,
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			if ae, ok := apperror.As(err); ok {
				return c.Status(ae.Status).JSON(ae)
			}
			return c.SendStatus(fiber.StatusInternalServerError)
		},
	})
	app.Use(BodySizeLimit(1<<10, map[string]int{"/upload": 8 << 10}))
	echo := func(c *fiber.Ctx) error { return c.SendString(string(rune('0' + len(c.Body())/1024))) }
	app.Post("/json", echo)
	app.Post("/upload", echo)

	// A real listener: app.Test can't send a chunked body (it writes a
	// Content-Length header for it).
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	go app.Listener(ln) //nolint:errcheck // stopped by Shutdown below
	defer app.Shutdown()
	base := "http://" + ln.Addr().String()

	send := func(path string, size int, chunked bool) int {
		var body io.Reader = bytes.NewReader(make([]byte, size))
		if chunked { // a reader of unknown length: the client sends it chunked
			body = io.MultiReader(body)
		}
		resp, err := http.Post(base+path, "application/octet-stream", body)
		if err != nil {
			return 0 // the server closed the connection after answering 413 mid-upload
		}
		defer resp.Body.Close()
		io.Copy(io.Discard, resp.Body)
		return resp.StatusCode
	}

	cases := []struct {
		name    string
		path    string
		size    int
		chunked bool
		want    int
	}{
		{"small body", "/json", 512, false, 200},
		{"too large", "/json", 4 << 10, false, 413},
		{"too large, chunked", "/json", 4 << 10, true, 413},
		{"small, chunked", "/json", 512, true, 200},
		{"upload within its limit", "/upload", 4 << 10, false, 200},
		{"upload over its limit", "/upload", 16 << 10, false, 413},
	}
	for _, tc := range cases {
		if got := send(tc.path, tc.size, tc.chunked); got != tc.want {
			t.Errorf("%s: status %d, want %d", tc.name, got, tc.want)
		}
	}
}

// An upload bigger than the server's BodyLimit is streamed, and the multipart
// form is still parsed from the stream.
func TestLargeUploadIsStreamed(t *testing.T) {
	app := fiber.New(fiber.Config{BodyLimit: 1 << 10, StreamRequestBody: true, DisablePreParseMultipartForm: true})
	app.Use(BodySizeLimit(1<<10, map[string]int{"/upload": 64 << 10}))
	app.Post("/upload", func(c *fiber.Ctx) error {
		fh, err := c.FormFile("audio_file")
		if err != nil {
			return c.Status(400).SendString(err.Error())
		}
		return c.SendString(strconv.FormatInt(fh.Size, 10))
	})

	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	part, _ := w.CreateFormFile("audio_file", "a.mp3")
	part.Write(make([]byte, 20<<10))
	w.Close()
	req := httptest.NewRequest("POST", "/upload", &body)
	req.Header.Set("Content-Type", w.FormDataContentType())
	resp, err := app.Test(req)
	if err != nil {
		t.Fatal(err)
	}
	got, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != 200 || string(got) != strconv.Itoa(20<<10) {
		t.Fatalf("status %d, body %q: want the 20 KB file", resp.StatusCode, got)
	}
}
