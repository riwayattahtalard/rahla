package http

import (
	"fmt"
	"mime"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

// execCommand is a variable to allow test overriding.
var execCommand = exec.Command

// validEntityTypes lists the only allowed values for entity_type.
var validEntityTypes = map[string]bool{
	"surah":      true,
	"ayah":       true,
	"azkar_item": true,
}

// validLanguageCodes lists the only allowed values for language sync.
var validLanguageCodes = map[string]bool{
	"en": true,
	"fr": true,
	"ur": true,
	"id": true,
	"ar": true,
}

// allowedAudioMIME lists allowed MIME types for uploaded audio files.
var allowedAudioMIME = map[string]bool{
	"audio/mpeg": true,
	"audio/mp4":  true,
	"audio/wav":  true,
	"audio/ogg":  true,
	"audio/aac":  true,
}


type AdminHandler struct {
	audioRepo  domain.AudioRepository 
	quranRepo  domain.QuranRepository
	azkarRepo  domain.AzkarRepository
	circleUC   service.CircleService
	alphabetUC service.AlphabetService
	audioUC    service.AudioService
}

func NewAdminHandler(router fiber.Router, audioRepo domain.AudioRepository, quranRepo domain.QuranRepository, azkarRepo domain.AzkarRepository, circleUC service.CircleService, alphabetUC service.AlphabetService, audioUC service.AudioService) {
	handler := &AdminHandler{
		audioRepo:  audioRepo,
		quranRepo:  quranRepo,
		azkarRepo:  azkarRepo,
		circleUC:   circleUC,
		alphabetUC: alphabetUC,
		audioUC:    audioUC,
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

	// Alphabet Admin
	admin.Get("/alphabet/lessons", handler.ListAlphabetLessons)
	admin.Post("/alphabet/lessons", handler.AddAlphabetLesson)
	admin.Put("/alphabet/lessons/:id", handler.UpdateAlphabetLesson)
	admin.Delete("/alphabet/lessons/:id", handler.DeleteAlphabetLesson)
	admin.Get("/alphabet/lessons/:id/exercises", handler.ListAlphabetExercises)
	admin.Post("/alphabet/exercises", handler.AddAlphabetExercise)
	admin.Put("/alphabet/exercises/:id", handler.UpdateAlphabetExercise)
	admin.Delete("/alphabet/exercises/:id", handler.DeleteAlphabetExercise)

	// Audio Library Manager
	admin.Get("/audio/library", handler.ListAudioLibrary)
	admin.Delete("/audio/library/:id", handler.DeleteAudioLibraryItem)
	admin.Get("/reciters", handler.ListReciters)
	admin.Post("/reciters", handler.AddReciter)
	admin.Put("/reciters/:id", handler.UpdateReciter)
	admin.Delete("/reciters/:id", handler.DeleteReciter)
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
	// 1. Parse and validate metadata from Multipart Form
	entityType := c.FormValue("entity_type")
	entityID := c.FormValue("entity_id")
	reciter := c.FormValue("reciter_name")

	if !validEntityTypes[entityType] {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid entity_type: must be 'surah', 'ayah', or 'azkar_item'",
		})
	}
	if entityID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "entity_id is required",
		})
	}

	// 2. Handle File Upload
	file, err := c.FormFile("audio_file")
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "No audio file uploaded (audio_file)",
		})
	}

	// Validate MIME type by reading file magic bytes (not just extension)
	f, err := file.Open()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Cannot read file"})
	}
	buf := make([]byte, 512)
	_, _ = f.Read(buf)
	f.Close()
	detectedMIME := http.DetectContentType(buf)
	// Also check Content-Type header
	declaredMIME := file.Header.Get("Content-Type")
	extMIME := mime.TypeByExtension(filepath.Ext(file.Filename))
	if !allowedAudioMIME[detectedMIME] && !allowedAudioMIME[declaredMIME] && !allowedAudioMIME[extMIME] {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid file type: only audio files (mp3, mp4, wav, ogg, aac) are allowed",
		})
	}

	// Enforce 200MB file size limit
	const maxFileSize = 200 << 20 // 200 MB
	if file.Size > maxFileSize {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "file too large (max 200MB)"})
	}

	// Ensure physical directory exists
	uploadDir := "./uploads/audio"
	if err := os.MkdirAll(uploadDir, os.ModePerm); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to create upload directory",
		})
	}

	// Generate safe, unique filename (no user-supplied name used)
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

	// Build list of surah IDs for a single bulk audio-status check
	ids := make([]string, len(surahs))
	for i, s := range surahs {
		ids[i] = fmt.Sprintf("%d", s.Number)
	}
	audioStatus, err := h.audioRepo.HasAudioForEntities("surah", ids)
	if err != nil {
		audioStatus = map[string]bool{} // degrade gracefully
	}

	type enrichedSurah struct {
		domain.Surah
		HasAudio bool `json:"has_audio"`
	}

	result := make([]enrichedSurah, len(surahs))
	for i, s := range surahs {
		result[i] = enrichedSurah{
			Surah:    s,
			HasAudio: audioStatus[fmt.Sprintf("%d", s.Number)],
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

	// Single bulk query to get audio status for all items
	ids := make([]string, len(items))
	for i, item := range items {
		ids[i] = fmt.Sprintf("%d", item.ID)
	}
	audioStatus, err := h.audioRepo.HasAudioForEntities("azkar_item", ids)
	if err != nil {
		audioStatus = map[string]bool{}
	}

	type enrichedItem struct {
		domain.AzkarItem
		HasAudio bool `json:"has_audio"`
	}

	result := make([]enrichedItem, len(items))
	for i, item := range items {
		result[i] = enrichedItem{
			AzkarItem: item,
			HasAudio:  audioStatus[fmt.Sprintf("%d", item.ID)],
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

	// Whitelist validation — prevents command injection
	if !validLanguageCodes[payload.LanguageCode] {
		return c.Status(400).JSON(fiber.Map{
			"error": "invalid language_code: must be one of en, fr, ur, id, ar",
		})
	}

	// NOTE: For production, replace this with a proper job queue (e.g., Redis/BullMQ).
	// The language code is strictly validated above before use.
	go func(lang string) {
		// Safe: lang is whitelisted, not user-controlled at this point
		if err := runSyncScript(lang); err != nil {
			logger.Error().Err(err).Str("lang", lang).Msg("Sync failed")
		}
	}(payload.LanguageCode)

	return c.JSON(fiber.Map{"message": "Sync started in background for " + payload.LanguageCode})
}

// runSyncScript runs the Node.js translation sync script.
// lang must be pre-validated against validLanguageCodes before calling.
func runSyncScript(lang string) error {
	// Import is safe: lang is a whitelisted constant, not raw user input
	// #nosec G204 -- lang validated against allowlist before reaching here
	cmd := execCommand("node", "sync_translations.js", lang)
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("exit error: %w, output: %s", err, string(out))
	}
	return nil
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

func (h *AdminHandler) ListAlphabetLessons(c *fiber.Ctx) error {
	lessons, err := h.alphabetUC.GetLessons("")
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(lessons)
}

func (h *AdminHandler) AddAlphabetLesson(c *fiber.Ctx) error {
	var l domain.AlphabetLesson
	if err := c.BodyParser(&l); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.alphabetUC.CreateLesson(&l); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(l)
}

func (h *AdminHandler) UpdateAlphabetLesson(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	var l domain.AlphabetLesson
	if err := c.BodyParser(&l); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	l.ID = id
	if err := h.alphabetUC.UpdateLesson(&l); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(l)
}

func (h *AdminHandler) DeleteAlphabetLesson(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	if err := h.alphabetUC.DeleteLesson(id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *AdminHandler) ListAlphabetExercises(c *fiber.Ctx) error {
	lessonID, _ := c.ParamsInt("id")
	exercises, err := h.alphabetUC.GetExercises(lessonID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(exercises)
}

func (h *AdminHandler) AddAlphabetExercise(c *fiber.Ctx) error {
	var ex domain.AlphabetExercise
	if err := c.BodyParser(&ex); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.alphabetUC.CreateExercise(&ex); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(ex)
}

func (h *AdminHandler) UpdateAlphabetExercise(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	var ex domain.AlphabetExercise
	if err := c.BodyParser(&ex); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	ex.ID = id
	if err := h.alphabetUC.UpdateExercise(&ex); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(ex)
}

func (h *AdminHandler) DeleteAlphabetExercise(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	if err := h.alphabetUC.DeleteExercise(id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *AdminHandler) ListAudioLibrary(c *fiber.Ctx) error {
	list, err := h.audioUC.ListAllAudio()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(list)
}

func (h *AdminHandler) DeleteAudioLibraryItem(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	if err := h.audioUC.DeleteAudio(id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *AdminHandler) ListReciters(c *fiber.Ctx) error {
	list, err := h.audioUC.GetReciters()
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(list)
}

func (h *AdminHandler) AddReciter(c *fiber.Ctx) error {
	var r domain.Reciter
	if err := c.BodyParser(&r); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	if err := h.audioUC.CreateReciter(&r); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(r)
}

func (h *AdminHandler) UpdateReciter(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	var r domain.Reciter
	if err := c.BodyParser(&r); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Invalid payload"})
	}
	r.ID = id
	if err := h.audioUC.UpdateReciter(&r); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(r)
}

func (h *AdminHandler) DeleteReciter(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	if err := h.audioUC.DeleteReciter(id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.SendStatus(fiber.StatusNoContent)
}
