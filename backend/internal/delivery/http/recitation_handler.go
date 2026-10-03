package http

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"sync"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/gofiber/fiber/v2"
)

const maxRecitationBytes = 10 << 20

// RecitationHandler relays recordings to the self-hosted Quran ASR service
// (asr/), so the app only ever talks to our own API.
type RecitationHandler struct {
	asrURL string
	client *http.Client

	mu        sync.Mutex
	up        bool
	checkedAt time.Time
}

func NewRecitationHandler(router fiber.Router, asrURL string, limiter fiber.Handler) {
	h := &RecitationHandler{asrURL: asrURL, client: &http.Client{Timeout: 60 * time.Second}}
	g := router.Group("/recitation")
	g.Get("/status", h.Status)
	g.Post("/transcribe", limiter, h.Transcribe)
}

// available reports whether the ASR service answers, cached for a minute.
// The check itself runs outside the lock: other requests use the cached
// answer meanwhile instead of queueing behind it.
func (h *RecitationHandler) available() bool {
	if h.asrURL == "" {
		return false
	}
	h.mu.Lock()
	if time.Since(h.checkedAt) < time.Minute {
		up := h.up
		h.mu.Unlock()
		return up
	}
	h.checkedAt = time.Now() // one checker at a time
	h.mu.Unlock()

	c := &http.Client{Timeout: 5 * time.Second}
	res, err := c.Get(h.asrURL + "/health")
	up := err == nil && res.StatusCode == http.StatusOK
	if res != nil {
		res.Body.Close()
	}
	h.mu.Lock()
	h.up = up
	h.mu.Unlock()
	return up
}

// GET /api/recitation/status → {"server_asr": bool}
func (h *RecitationHandler) Status(c *fiber.Ctx) error {
	return c.JSON(fiber.Map{"server_asr": h.available()})
}

// POST /api/recitation/transcribe (multipart "file") → {"text": "..."}
func (h *RecitationHandler) Transcribe(c *fiber.Ctx) error {
	if !h.available() {
		return apperror.New(http.StatusServiceUnavailable, "ASR_UNAVAILABLE", "server speech recognition is not running")
	}
	fh, err := c.FormFile("file")
	if err != nil {
		return apperror.BadRequest("audio file is required")
	}
	if fh.Size > maxRecitationBytes {
		return apperror.New(http.StatusRequestEntityTooLarge, "TOO_LARGE", "recording is too long")
	}
	src, err := fh.Open()
	if err != nil {
		return apperror.BadRequest("could not read audio")
	}
	defer src.Close()

	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	part, err := w.CreateFormFile("file", fh.Filename)
	if err != nil {
		return err
	}
	if _, err := io.Copy(part, src); err != nil {
		return err
	}
	w.Close()

	req, err := http.NewRequestWithContext(c.UserContext(), http.MethodPost, h.asrURL+"/transcribe", &body)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", w.FormDataContentType())
	res, err := h.client.Do(req)
	if err != nil {
		logger.Warn().Err(err).Msg("asr request failed")
		h.mu.Lock()
		h.checkedAt = time.Time{} // re-check health next time
		h.mu.Unlock()
		return apperror.New(http.StatusBadGateway, "ASR_FAILED", "speech recognition failed")
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusServiceUnavailable { // all transcription slots busy
		return apperror.New(http.StatusServiceUnavailable, "ASR_BUSY", "speech recognition is busy, try again")
	}
	if res.StatusCode != http.StatusOK {
		return apperror.New(http.StatusUnprocessableEntity, "ASR_REJECTED", "the recording could not be transcribed")
	}
	var out struct {
		Text string `json:"text"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(&out); err != nil {
		return apperror.New(http.StatusBadGateway, "ASR_FAILED", "invalid response from speech recognition")
	}
	return c.JSON(fiber.Map{"text": out.Text})
}
