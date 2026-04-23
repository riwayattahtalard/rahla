package http

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/username/quarn-backend/internal/domain"
	"os/exec"
)


type AdminHandler struct {
	audioRepo domain.AudioRepository 
	quranRepo domain.QuranRepository
	azkarRepo domain.AzkarRepository
	circleUC  domain.CircleUsecase
}

func NewAdminHandler(router fiber.Router, audioRepo domain.AudioRepository, quranRepo domain.QuranRepository, azkarRepo domain.AzkarRepository, circleUC domain.CircleUsecase) {
	handler := &AdminHandler{
		audioRepo: audioRepo,
		quranRepo: quranRepo,
		azkarRepo: azkarRepo,
		circleUC:  circleUC,
	}
	
	admin := router
	admin.Post("/audio/upload", handler.UploadAudio)
	
	// Quran Admin
	admin.Get("/quran/surahs", handler.ListSurahs)
	admin.Post("/quran/surah", handler.AddSurah)
	admin.Put("/quran/surah", handler.UpdateSurah)
	admin.Delete("/quran/surah/:number", handler.DeleteSurah)
	admin.Get("/quran/surahs/:number/ayahs", handler.ListAyahs)
	admin.Post("/quran/ayah", handler.AddAyah)
	admin.Put("/quran/ayah", handler.UpdateAyah)
	admin.Delete("/quran/ayah/:id", handler.DeleteAyah)
	
	admin.Get("/azkar/items", handler.ListAzkarItems)
	admin.Post("/azkar/item", handler.AddAzkarItem)
	admin.Put("/azkar/item", handler.UpdateAzkarItem)
	admin.Delete("/azkar/item/:id", handler.DeleteAzkarItem)
	admin.Get("/azkar/categories", handler.ListCategories)
	admin.Post("/azkar/category", handler.AddAzkarCategory)
	admin.Get("/languages/status", handler.GetLanguageStatus)
	admin.Post("/languages/sync", handler.SyncTranslations)

	// Ecosystem Admin
	admin.Get("/circles", handler.ListAllCircles)
	admin.Delete("/circles/:id", handler.DeleteCircle)
	admin.Get("/ecosystem/stats", handler.GetEcosystemStats)
}



func (h *AdminHandler) AddAzkarCategory(c *fiber.Ctx) error {
	var cat domain.AzkarCategory
	if err := c.BodyParser(&cat); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	// We need to implement CreateCategory in the repo/usecase if not there
	// Assuming I've added it to the repository interface now
	if err := h.azkarRepo.CreateCategory(&cat); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(cat)
}

func (h *AdminHandler) UploadAudio(c *fiber.Ctx) error {
	// 1. Parse metadata from Multipart Form
	entityType := c.FormValue("entity_type") // 'ayah', 'surah', 'azkar_item'
	entityID := c.FormValue("entity_id")
	reciter := c.FormValue("reciter_name")

	if entityType == "" || entityID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "entity_type and entity_id are required",
		})
	}

	// 2. Handle File Upload
	file, err := c.FormFile("audio_file")
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "No audio file uploaded (audio_file)",
		})
	}

	// Ensure physical directory exists
	uploadDir := "./uploads/audio"
	if err := os.MkdirAll(uploadDir, os.ModePerm); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to create upload directory",
		})
	}

	// Generate safe, unique filename
	ext := filepath.Ext(file.Filename)
	uniqueName := fmt.Sprintf("%s_%s_%s%s", entityType, entityID, uuid.New().String()[:8], ext)
	savePath := filepath.Join(uploadDir, uniqueName)

	// Save file to disk
	if err := c.SaveFile(file, savePath); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to save file on server",
		})
	}

	// 3. Save metadata to Database
	// Relative path for the URL (which will be prefix with the domain)
	fileURL := fmt.Sprintf("/uploads/audio/%s", uniqueName)

	audioEntry := &domain.AudioMetadata{
		EntityType:  entityType,
		EntityID:    entityID,
		ReciterName: reciter,
		FileURL:     fileURL,
		FileSize:    int(file.Size),
		Format:      ext[1:], // remove the dot
	}

	if err := h.audioRepo.Create(audioEntry); err != nil {
		// Cleanup the file if DB save fails
		os.Remove(savePath)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to save metadata to database",
		})
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"message": "Recording uploaded and linked successfully",
		"data":    audioEntry,
	})
}

func (h *AdminHandler) AddSurah(c *fiber.Ctx) error {
	var s domain.Surah
	if err := c.BodyParser(&s); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.quranRepo.CreateSurah(&s); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(s)
}

func (h *AdminHandler) UpdateSurah(c *fiber.Ctx) error {
	var s domain.Surah
	if err := c.BodyParser(&s); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.quranRepo.UpdateSurah(&s); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(s)
}

func (h *AdminHandler) DeleteSurah(c *fiber.Ctx) error {
	num, _ := c.ParamsInt("number")
	if err := h.quranRepo.DeleteSurah(num); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *AdminHandler) ListSurahs(c *fiber.Ctx) error {
	surahs, err := h.quranRepo.GetSurahs()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}

	type enrichedSurah struct {
		domain.Surah
		HasAudio bool `json:"has_audio"`
	}

	result := make([]enrichedSurah, len(surahs))
	for i, s := range surahs {
		audio, _ := h.audioRepo.GetByEntity("surah", fmt.Sprintf("%d", s.Number), 0)
		result[i] = enrichedSurah{
			Surah:    s,
			HasAudio: audio != nil,
		}
	}

	return c.JSON(result)
}

func (h *AdminHandler) ListAyahs(c *fiber.Ctx) error {
	surahID, _ := strconv.Atoi(c.Params("number"))
	lang := c.Query("lang", "en")
	ayahs, err := h.quranRepo.GetAyahsBySurah(surahID, lang, 1)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(ayahs)
}


func (h *AdminHandler) AddAyah(c *fiber.Ctx) error {
	var a domain.Ayah
	if err := c.BodyParser(&a); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.quranRepo.CreateAyah(&a); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(a)
}

func (h *AdminHandler) UpdateAyah(c *fiber.Ctx) error {
	var a domain.Ayah
	if err := c.BodyParser(&a); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.quranRepo.UpdateAyah(&a); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(a)
}

func (h *AdminHandler) DeleteAyah(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	if err := h.quranRepo.DeleteAyah(id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *AdminHandler) AddAzkarItem(c *fiber.Ctx) error {
	var i domain.AzkarItem
	if err := c.BodyParser(&i); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.azkarRepo.CreateItem(&i); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(i)
}

func (h *AdminHandler) UpdateAzkarItem(c *fiber.Ctx) error {
	var i domain.AzkarItem
	if err := c.BodyParser(&i); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.azkarRepo.UpdateItem(&i); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(i)
}

func (h *AdminHandler) DeleteAzkarItem(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	if err := h.azkarRepo.DeleteItem(id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *AdminHandler) ListAzkarItems(c *fiber.Ctx) error {
	items, err := h.azkarRepo.GetAllItems()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}

	// Enrich with audio status
	// Enrich with audio status
	type enrichedItem struct {
		domain.AzkarItem
		HasAudio bool `json:"has_audio"`
	}

	result := make([]enrichedItem, len(items))
	for i, item := range items {
		// Check for audio for this item using its real ID
		audio, _ := h.audioRepo.GetByEntity("azkar_item", fmt.Sprintf("%d", item.ID), 0) 
		result[i] = enrichedItem{
			AzkarItem: item,
			HasAudio:  audio != nil,
		}
	}

	return c.JSON(result)
}

func (h *AdminHandler) ListCategories(c *fiber.Ctx) error {
	cats, err := h.azkarRepo.GetCategoriesWithItems()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	
	// Just return categories without items for the dropdown
	type catLite struct {
		ID          string `json:"id"`
		NameEn      string `json:"name_en"`
		NameAr      string `json:"name_ar"`
		SectionName string `json:"section_name"`
	}
	
	result := make([]catLite, len(cats))
	for i, cat := range cats {
		result[i] = catLite{ID: cat.ID, NameEn: cat.NameEn, NameAr: cat.NameAr, SectionName: cat.SectionName}
	}
	
	return c.JSON(result)
}

func (h *AdminHandler) GetLanguageStatus(c *fiber.Ctx) error {
	stats, err := h.quranRepo.GetLanguageStats()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(stats)
}
func (h *AdminHandler) SyncTranslations(c *fiber.Ctx) error {
	var payload struct {
		LanguageCode string `json:"language_code"`
	}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}

	if payload.LanguageCode == "" {
		return c.Status(400).JSON(fiber.Map{"error": "Language code is required"})
	}

	// For production, this should be a job queue. 
	// For now we spawn a background process.
	go func() {

		cmd := exec.Command("node", "sync_translations.js", payload.LanguageCode)
		out, err := cmd.CombinedOutput()
		if err != nil {
			fmt.Printf("Sync failed for %s: %v\nOutput: %s\n", payload.LanguageCode, err, string(out))
		}
	}()

	return c.JSON(fiber.Map{"message": "Sync started in background for " + payload.LanguageCode})
}

func (h *AdminHandler) ListAllCircles(c *fiber.Ctx) error {
	circles, err := h.circleUC.GetAllCircles()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(circles)
}

func (h *AdminHandler) DeleteCircle(c *fiber.Ctx) error {
	id := c.Params("id")
	if err := h.circleUC.DeleteCircle(id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *AdminHandler) GetEcosystemStats(c *fiber.Ctx) error {
	stats, err := h.circleUC.GetGlobalStats()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(stats)
}
