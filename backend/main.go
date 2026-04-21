package main

import (
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/joho/godotenv"
	"github.com/username/quarn-backend/internal/database"
	"github.com/username/quarn-backend/internal/delivery/http"
	"github.com/username/quarn-backend/internal/pkg/authutil"
	"github.com/username/quarn-backend/internal/pkg/email"
	"github.com/username/quarn-backend/internal/repository/postgres"
	"github.com/username/quarn-backend/internal/usecase"
)

func main() {
	// Load .env if it exists
	godotenv.Load()

	// Connect to Database
	database.Connect()

	app := fiber.New(fiber.Config{
		AppName: "Quarn Backend v1.0",
		// Global Error Handler
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			code := fiber.StatusInternalServerError
			if e, ok := err.(*fiber.Error); ok {
				code = e.Code
			}
			return c.Status(code).JSON(fiber.Map{
				"error": err.Error(),
			})
		},
	})

	// Middleware
	app.Use(logger.New())
	app.Use(cors.New())

	// Serve static files from the uploads and static directory
	app.Static("/uploads", "./uploads")
	app.Static("/static", "./static")

	// Health Check
	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"status": "healthy",
			"app":    "Quarn API",
		})
	})

	// API Routes
	apiGroup := app.Group("/api")

	// Initialize Auth Components
	jwtConfig := authutil.JWTConfig{
		Secret:        os.Getenv("JWT_SECRET"),
		AccessExpiry:  15 * time.Minute,
		RefreshExpiry: 7 * 24 * time.Hour,
	}
	if jwtConfig.Secret == "" {
		jwtConfig.Secret = "super-secret-key-change-me"
	}

	// Initialize Email Service (Mailtrap API)
	emailSvc := email.NewMailService(
		os.Getenv("MAILTRAP_TOKEN"),
		os.Getenv("MAILTRAP_SENDER_EMAIL"),
		os.Getenv("MAILTRAP_SENDER_NAME"),
	)
	if os.Getenv("MAILTRAP_TOKEN") == "" {
		log.Println("Warning: MAILTRAP_TOKEN not set, emails will not be sent")
	}

	authRepo := postgres.NewAuthRepository(database.DB)
	authUC := usecase.NewAuthUseCase(authRepo, jwtConfig, emailSvc)
	http.NewAuthHandler(apiGroup, authUC)

	// Azkar Features
	azkarRepo := postgres.NewAzkarRepository(database.DB)
	azkarUC := usecase.NewAzkarUseCase(azkarRepo)
	http.NewAzkarHandler(apiGroup, azkarUC)

	// Quran Features
	quranRepo := postgres.NewQuranRepository(database.DB)
	quranUC := usecase.NewQuranUseCase(quranRepo)
	http.NewQuranHandler(apiGroup, quranUC)

	// Audio Features
	audioRepo := postgres.NewAudioRepository(database.DB)
	audioUC := usecase.NewAudioUsecase(audioRepo)
	http.NewAudioHandler(apiGroup, audioUC)

	// Admin Features
	http.NewAdminHandler(apiGroup, audioRepo, quranRepo, azkarRepo)

	// Analytics Features
	analyticsRepo := postgres.NewAnalyticsRepository(database.DB)
	analyticsUC := usecase.NewAnalyticsUsecase(analyticsRepo)
	http.NewAnalyticsHandler(apiGroup, analyticsUC)

	// Global Search Engine
	searchRepo := postgres.NewSearchRepository(database.DB)
	searchUC := usecase.NewSearchUseCase(searchRepo)
	http.NewSearchHandler(apiGroup, searchUC)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server starting on port %s", port)
	
	// Graceful shutdown
	go func() {
		if err := app.Listen(":" + port); err != nil {
			log.Panic(err)
		}
	}()

	c := make(chan os.Signal, 1)
	signal.Notify(c, os.Interrupt, syscall.SIGTERM)

	<-c // Wait for signal
	log.Println("Gracefully shutting down...")
	_ = app.Shutdown()

	log.Println("Running cleanup tasks...")
	database.DB.Close()
	log.Println("Fiber was successfuly shutdown.")
}
