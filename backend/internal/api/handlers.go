package api

import (
	"github.com/gofiber/fiber/v2"
	"github.com/username/quarn-backend/internal/database"
	"github.com/username/quarn-backend/internal/models"
)

func GetAzkarCategories(c *fiber.Ctx) error {
	rows, err := database.DB.Query("SELECT id, name_en, name_ar, icon FROM azkar_categories")
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	defer rows.Close()

	var categories []models.AzkarCategory
	for rows.Next() {
		var cat models.AzkarCategory
		if err := rows.Scan(&cat.ID, &cat.NameEn, &cat.NameAr, &cat.Icon); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		categories = append(categories, cat)
	}

	return c.JSON(categories)
}

func GetSurahs(c *fiber.Ctx) error {
	rows, err := database.DB.Query("SELECT number, name_ar, name_en, revelation_type, ayahs_count FROM surahs")
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	defer rows.Close()

	var surahs []models.Surah
	for rows.Next() {
		var s models.Surah
		if err := rows.Scan(&s.Number, &s.Name, &s.EnglishName, &s.RevelationType, &s.AyahsCount); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		surahs = append(surahs, s)
	}

	return c.JSON(surahs)
}
