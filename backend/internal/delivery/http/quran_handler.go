package http

import (
	"strconv"
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/domain"
)

type QuranHandler struct {
	useCase domain.QuranUseCase
}

func NewQuranHandler(router fiber.Router, useCase domain.QuranUseCase) {
	handler := &QuranHandler{useCase: useCase}

	quran := router.Group("/quran")
	quran.Get("/surahs", handler.GetSurahs)
	quran.Get("/surahs/:number", handler.GetSurahContent)
	quran.Get("/juz", handler.GetJuzList)
	quran.Get("/juz/:number", handler.GetJuzContent)
	quran.Post("/bookmark", handler.ToggleBookmark)
	quran.Get("/bookmarks", handler.GetBookmarks)
}

func (h *QuranHandler) GetSurahs(c *fiber.Ctx) error {
	surahs, err := h.useCase.GetAllSurahs()
	if err != nil {
		return err
	}
	return c.JSON(surahs)
}

func (h *QuranHandler) GetSurahContent(c *fiber.Ctx) error {
	num, _ := strconv.Atoi(c.Params("number"))
	ayahs, err := h.useCase.GetSurahContent(num)
	if err != nil {
		return err
	}
	return c.JSON(ayahs)
}

func (h *QuranHandler) GetJuzList(c *fiber.Ctx) error {
	juzs, err := h.useCase.GetJuzList()
	if err != nil {
		return err
	}
	return c.JSON(juzs)
}

func (h *QuranHandler) GetJuzContent(c *fiber.Ctx) error {
	num, _ := strconv.Atoi(c.Params("number"))
	ayahs, err := h.useCase.GetJuzContent(num)
	if err != nil {
		return err
	}
	return c.JSON(ayahs)
}

func (h *QuranHandler) ToggleBookmark(c *fiber.Ctx) error {
	userID := "00000000-0000-0000-0000-000000000000"
	
	payload := struct {
		Type string `json:"type"`
		ID   string `json:"id"`
	}{}
	if err := c.BodyParser(&payload); err != nil {
		return err
	}

	isBookmarked, err := h.useCase.ToggleBookmark(userID, payload.Type, payload.ID)
	if err != nil {
		return err
	}

	return c.JSON(fiber.Map{
		"is_bookmarked": isBookmarked,
	})
}

func (h *QuranHandler) GetBookmarks(c *fiber.Ctx) error {
	userID := "00000000-0000-0000-0000-000000000000"
	
	bookmarks, err := h.useCase.GetBookmarks(userID)
	if err != nil {
		return err
	}

	return c.JSON(bookmarks)
}
