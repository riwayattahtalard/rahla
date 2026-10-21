package http

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

type StoryHandler struct {
	service service.StoryService
}

// NewStoryHandler registers the stories of the prophets on the public group:
// guests can read them too.
func NewStoryHandler(public fiber.Router, svc service.StoryService) {
	h := &StoryHandler{service: svc}
	public.Get("/stories", h.List)
	public.Get("/stories/:slug", h.Get)
}

// NewStoryAdminHandler registers story management under the admin group
// (already guarded by JWT + AdminMiddleware).
func NewStoryAdminHandler(admin fiber.Router, svc service.StoryService) {
	h := &StoryHandler{service: svc}
	g := admin.Group("/stories")
	g.Get("/", h.AdminList)
	g.Post("/", h.CreateProphet)
	g.Post("/upload", h.Upload)
	g.Put("/chapters/:id", h.UpdateChapter)
	g.Delete("/chapters/:id", h.DeleteChapter)
	g.Post("/chapters", h.CreateChapter)
	g.Get("/:id/chapters", h.AdminChapters)
	g.Put("/:id", h.UpdateProphet)
	g.Delete("/:id", h.DeleteProphet)
}

// GET /api/stories?lang=fr
func (h *StoryHandler) List(c *fiber.Ctx) error {
	stories, err := h.service.List(c.Query("lang", "en"))
	if err != nil {
		return err
	}
	return c.JSON(stories)
}

// GET /api/stories/:slug?lang=fr&reciter_id=1
func (h *StoryHandler) Get(c *fiber.Ctx) error {
	story, err := h.service.Get(c.Params("slug"), c.Query("lang", "en"), c.QueryInt("reciter_id", 1))
	if err != nil {
		return err
	}
	return c.JSON(story)
}

// ── Admin ────────────────────────────────────────────────────────────────────

func (h *StoryHandler) AdminList(c *fiber.Ctx) error {
	prophets, err := h.service.AdminList()
	if err != nil {
		return err
	}
	return c.JSON(prophets)
}

func (h *StoryHandler) AdminChapters(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	chapters, err := h.service.AdminChapters(id)
	if err != nil {
		return err
	}
	return c.JSON(chapters)
}

func (h *StoryHandler) CreateProphet(c *fiber.Ctx) error {
	var p domain.Prophet
	if err := c.BodyParser(&p); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.CreateProphet(&p); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(p)
}

func (h *StoryHandler) UpdateProphet(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	var p domain.Prophet
	if err := c.BodyParser(&p); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	p.ID = id
	if err := h.service.UpdateProphet(&p); err != nil {
		return err
	}
	return c.JSON(p)
}

func (h *StoryHandler) DeleteProphet(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	if err := h.service.DeleteProphet(id); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *StoryHandler) CreateChapter(c *fiber.Ctx) error {
	var ch domain.ProphetChapter
	if err := c.BodyParser(&ch); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.CreateChapter(&ch); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(ch)
}

func (h *StoryHandler) UpdateChapter(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	var ch domain.ProphetChapter
	if err := c.BodyParser(&ch); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	ch.ID = id
	if err := h.service.UpdateChapter(&ch); err != nil {
		return err
	}
	return c.JSON(ch)
}

func (h *StoryHandler) DeleteChapter(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	if err := h.service.DeleteChapter(id); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// allowedImageTypes maps an accepted picture extension to the content type
// its bytes must sniff as.
var allowedImageTypes = map[string]string{".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}

// POST /api/admin/stories/upload (multipart: file, kind=image|audio) → {"url"}.
// A story picture or a narration recording; the URL is then saved on the
// story or chapter. Same rules as the audio library: an allowlisted
// extension, a content check, and a server-chosen file name.
func (h *StoryHandler) Upload(c *fiber.Ctx) error {
	kind := c.FormValue("kind")
	if kind != "image" && kind != "audio" {
		return apperror.BadRequest("kind must be 'image' or 'audio'")
	}
	file, err := c.FormFile("file")
	if err != nil {
		return apperror.BadRequest("no file uploaded (file)")
	}
	ext := strings.ToLower(filepath.Ext(file.Filename))
	maxSize := int64(domain.MaxStoryUploadImage)
	if kind == "image" {
		if _, ok := allowedImageTypes[ext]; !ok {
			return apperror.BadRequest("invalid file type: only jpg, png or webp pictures are allowed")
		}
	} else {
		maxSize = domain.MaxStoryUploadAudio
		if !allowedAudioExt[ext] {
			return apperror.BadRequest("invalid file type: only audio files (mp3, m4a, mp4, wav, ogg, aac) are allowed")
		}
	}
	if file.Size > maxSize {
		return apperror.BadRequest(fmt.Sprintf("file too large (max %d MB)", maxSize>>20))
	}

	f, err := file.Open()
	if err != nil {
		return apperror.BadRequest("cannot read the uploaded file")
	}
	buf := make([]byte, 512)
	n, _ := f.Read(buf) // a read error leaves n == 0, rejected below
	f.Close()
	if n == 0 {
		return apperror.BadRequest("empty or unreadable file")
	}
	sniffed := http.DetectContentType(buf[:n])
	if kind == "image" && sniffed != allowedImageTypes[ext] {
		return apperror.BadRequest("the file content does not match its extension")
	}
	if kind == "audio" && (strings.HasPrefix(sniffed, "text/") || strings.HasPrefix(sniffed, "image/") || sniffed == "application/pdf" || sniffed == "application/zip") {
		return apperror.BadRequest("the file content is not audio")
	}

	dir := "./uploads/stories"
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return fmt.Errorf("create upload directory: %w", err)
	}
	name := fmt.Sprintf("%s_%s%s", kind, uuid.New().String(), ext)
	if err := c.SaveFile(file, filepath.Join(dir, name)); err != nil {
		return fmt.Errorf("save story upload: %w", err)
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"url": "/uploads/stories/" + name})
}
