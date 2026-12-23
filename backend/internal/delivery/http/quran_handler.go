package http

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type QuranHandler struct {
	service service.QuranService
}

// NewQuranContentHandler: the Quran text, public (guests read it too).
func NewQuranContentHandler(public fiber.Router, service service.QuranService) {
	handler := &QuranHandler{service: service}
	public.Get("/quran/surahs", handler.GetSurahs)
	public.Get("/quran/surahs/:number", handler.GetSurahContent)
	public.Get("/quran/pages/:page", handler.GetPageContent)
	public.Get("/quran/words/:surah/:ayah", handler.GetWords)
	public.Get("/quran/tajweed/:surah", handler.GetTajweed)
	public.Get("/quran/words/:surah", handler.GetSurahWords)
	public.Get("/quran/tafsir/:surah", handler.GetSurahTafsir)
	public.Get("/quran/bundle/:kind", handler.GetBundle)
	public.Get("/quran/juz", handler.GetJuzList)
	public.Get("/quran/juz/:number", handler.GetJuzContent)
}

// NewQuranHandler: bookmarks, verse notes and reading progress (an account is needed).
func NewQuranHandler(router fiber.Router, service service.QuranService) {
	handler := &QuranHandler{service: service}

	quran := router.Group("/quran")
	quran.Post("/bookmark", handler.ToggleBookmark)
	quran.Get("/bookmarks", handler.GetBookmarks)
	quran.Get("/notes", handler.GetNotes)
	quran.Put("/notes/:surah/:ayah", handler.SetNote)
	quran.Get("/progress", handler.GetProgress)
	quran.Post("/progress", handler.UpdateProgress)
}

func (h *QuranHandler) GetProgress(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "unauthorized"})
	}
	p, err := h.service.GetProgress(userID)
	if err != nil {
		return err
	}
	if p == nil {
		return c.Status(404).JSON(fiber.Map{"error": "No progress found"})
	}
	return c.JSON(p)
}

func (h *QuranHandler) UpdateProgress(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "unauthorized"})
	}
	p := new(domain.QuranProgress)
	if err := c.BodyParser(p); err != nil {
		return err
	}
	p.UserID = userID
	if err := h.service.UpdateProgress(p); err != nil {
		return err
	}
	return c.JSON(p)
}

func (h *QuranHandler) GetSurahs(c *fiber.Ctx) error {
	surahs, err := h.service.GetAllSurahs()
	if err != nil {
		return err
	}
	return c.JSON(surahs)
}

// GET /api/quran/words/:surah/:ayah — word-by-word meanings of one ayah.
func (h *QuranHandler) GetWords(c *fiber.Ctx) error {
	surah, err1 := c.ParamsInt("surah")
	ayah, err2 := c.ParamsInt("ayah")
	if err1 != nil || err2 != nil {
		return apperror.BadRequest("invalid ayah reference")
	}
	words, err := h.service.GetWords(surah, ayah)
	if err != nil {
		return err
	}
	return c.JSON(words)
}

// GET /api/quran/words/:surah — [[words of ayah 1], [ayah 2]…]: the
// word-by-word of a whole surah, for the app to keep offline.
func (h *QuranHandler) GetSurahWords(c *fiber.Ctx) error {
	surah, err := c.ParamsInt("surah")
	if err != nil {
		return apperror.BadRequest("invalid surah")
	}
	words, err := h.service.GetSurahWords(surah)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "public, max-age=86400")
	return c.JSON(words)
}

// GET /api/quran/tafsir/:surah?lang=fr — { source, lang, ayahs: [...] }: the
// commentary of a whole surah, for the app to keep offline. An empty ayah
// belongs to the group commented with the ayah before it.
func (h *QuranHandler) GetSurahTafsir(c *fiber.Ctx) error {
	surah, err := c.ParamsInt("surah")
	if err != nil {
		return apperror.BadRequest("invalid surah")
	}
	t, err := h.service.GetSurahTafsir(c.UserContext(), surah, c.Query("lang", "en"))
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "public, max-age=86400")
	return c.JSON(t)
}

// bundleLimits: the widest range one bundle may cover, per kind.
var bundleLimits = map[string]struct{ max, span int }{
	"text":    {domain.TotalSurahs, 20},  // surahs
	"pages":   {604, 50},                 // mushaf pages
	"words":   {domain.TotalSurahs, 20},  // surahs
	"tajweed": {domain.TotalSurahs, 114}, // surahs
}

// GET /api/quran/bundle/:kind?from=1&to=20&lang=fr&reciter_id=1 — several
// surahs (text, words, tajweed) or mushaf pages in one answer, keyed by
// number: { "1": <what /quran/surahs/1, /quran/pages/1… return>, ... }.
// For offline downloads: a whole pack in a few requests, within the rate limit.
func (h *QuranHandler) GetBundle(c *fiber.Ctx) error {
	kind := c.Params("kind")
	limit, ok := bundleLimits[kind]
	if !ok {
		return apperror.BadRequest("unknown bundle")
	}
	from, to := c.QueryInt("from", 1), c.QueryInt("to", 0)
	if from < 1 || to < from || to > limit.max || to-from+1 > limit.span {
		return apperror.BadRequest(fmt.Sprintf("range must be within 1-%d, %d at most", limit.max, limit.span))
	}
	lang, reciterID := c.Query("lang", "en"), c.QueryInt("reciter_id", 1)
	out := make(map[string]any, to-from+1)
	for n := from; n <= to; n++ {
		var item any
		var err error
		switch kind {
		case "text":
			item, err = h.service.GetSurahContent(n, lang, reciterID)
		case "pages":
			item, err = h.service.GetPageContent(n, lang, reciterID)
		case "words":
			item, err = h.service.GetSurahWords(n)
		case "tajweed":
			item, err = h.service.GetTajweed(n)
		}
		if err != nil {
			return err
		}
		out[strconv.Itoa(n)] = item
	}
	c.Set(fiber.HeaderCacheControl, "public, max-age=3600")
	return c.JSON(out)
}

// GET /api/quran/tajweed/:surah — { "<verse>": [[rule, start, end], ...] }:
// which characters of ayahs.text_ar follow which tajweed rule. Offsets count
// code points (the same as JavaScript string indices for Arabic text).
func (h *QuranHandler) GetTajweed(c *fiber.Ctx) error {
	surah, err := c.ParamsInt("surah")
	if err != nil {
		return apperror.BadRequest("invalid surah")
	}
	spans, err := h.service.GetTajweed(surah)
	if err != nil {
		return err
	}
	// The data only changes with a migration: let phones and proxies keep it.
	c.Set(fiber.HeaderCacheControl, "public, max-age=86400")
	return c.JSON(spans)
}

// GET /api/quran/pages/:page?lang=en&reciter_id=1 — one mushaf page (1-604).
func (h *QuranHandler) GetPageContent(c *fiber.Ctx) error {
	page, err := c.ParamsInt("page")
	if err != nil {
		return apperror.BadRequest("invalid page")
	}
	ayahs, err := h.service.GetPageContent(page, c.Query("lang", "en"), c.QueryInt("reciter_id", 1))
	if err != nil {
		return err
	}
	return c.JSON(ayahs)
}

func (h *QuranHandler) GetSurahContent(c *fiber.Ctx) error {
	num, perr := paramInt(c, "number")
	if perr != nil {
		return perr
	}
	lang := c.Query("lang", "en")
	reciterID := c.QueryInt("reciter_id", 1)
	ayahs, err := h.service.GetSurahContent(num, lang, reciterID)
	if err != nil {
		return err
	}
	return c.JSON(ayahs)
}

func (h *QuranHandler) GetJuzList(c *fiber.Ctx) error {
	juzs, err := h.service.GetJuzList()
	if err != nil {
		return err
	}
	return c.JSON(juzs)
}

func (h *QuranHandler) GetJuzContent(c *fiber.Ctx) error {
	num, perr := paramInt(c, "number")
	if perr != nil {
		return perr
	}
	lang := c.Query("lang", "en")
	reciterID := c.QueryInt("reciter_id", 1)
	ayahs, err := h.service.GetJuzContent(num, lang, reciterID)
	if err != nil {
		return err
	}
	return c.JSON(ayahs)
}

func (h *QuranHandler) ToggleBookmark(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "unauthorized"})
	}

	payload := struct {
		Type string `json:"type"`
		ID   string `json:"id"`
	}{}
	if err := c.BodyParser(&payload); err != nil {
		return apperror.BadRequest("invalid request body")
	}

	isBookmarked, err := h.service.ToggleBookmark(userID, payload.Type, payload.ID)
	if err != nil {
		return err
	}

	return c.JSON(fiber.Map{
		"is_bookmarked": isBookmarked,
	})
}

func (h *QuranHandler) GetBookmarks(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "unauthorized"})
	}

	bookmarks, err := h.service.GetBookmarks(userID)
	if err != nil {
		return err
	}

	return c.JSON(bookmarks)
}

func (h *QuranHandler) GetNotes(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	notes, err := h.service.GetNotes(userID)
	if err != nil {
		return err
	}
	return c.JSON(notes)
}

// SetNote: PUT /quran/notes/:surah/:ayah {"note": "..."}; an empty note deletes it.
func (h *QuranHandler) SetNote(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	surah, err1 := c.ParamsInt("surah")
	ayah, err2 := c.ParamsInt("ayah")
	if err1 != nil || err2 != nil {
		return apperror.BadRequest("invalid verse")
	}
	payload := struct {
		Note string `json:"note"`
	}{}
	if err := c.BodyParser(&payload); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.SetNote(userID, surah, ayah, payload.Note); err != nil {
		return err
	}
	return c.JSON(fiber.Map{"note": strings.TrimSpace(payload.Note)})
}
