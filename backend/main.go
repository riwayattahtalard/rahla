package main

import (
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/limiter"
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

	// CORS — restrict to known origins in production
	allowedOrigins := os.Getenv("ALLOWED_ORIGINS")
	if allowedOrigins == "" {
		allowedOrigins = "http://localhost:3000,http://localhost:8081"
	}
	app.Use(cors.New(cors.Config{
		AllowOrigins: allowedOrigins,
		AllowMethods: "GET,POST,PUT,DELETE,OPTIONS",
		AllowHeaders: "Content-Type,Authorization",
		MaxAge:       86400,
	}))

	// Global rate limiter: 60 req/min per IP
	app.Use(limiter.New(limiter.Config{
		Max:        60,
		Expiration: 1 * time.Minute,
	}))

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
	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("FATAL: JWT_SECRET environment variable is not set. Refusing to start.")
	}
	jwtConfig := authutil.JWTConfig{
		Secret:        jwtSecret,
		AccessExpiry:  24 * time.Hour,
		RefreshExpiry: 7 * 24 * time.Hour,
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

	// Stricter rate limit for auth endpoints: 10 req/min per IP
	authLimiter := limiter.New(limiter.Config{
		Max:        10,
		Expiration: 1 * time.Minute,
	})
	http.NewAuthHandler(apiGroup, authUC, jwtConfig.Secret, authLimiter)

	// Create Protected Group
	protected := apiGroup.Group("/", http.JWTMiddleware(jwtConfig.Secret))

	// Azkar Features
	azkarRepo := postgres.NewAzkarRepository(database.DB)
	azkarUC := usecase.NewAzkarUseCase(azkarRepo)
	http.NewAzkarHandler(protected, azkarUC)

	// Quran Features
	quranRepo := postgres.NewQuranRepository(database.DB)
	quranUC := usecase.NewQuranUseCase(quranRepo)
	http.NewQuranHandler(protected, quranUC)

	// Audio Features
	audioRepo := postgres.NewAudioRepository(database.DB)
	audioUC := usecase.NewAudioUsecase(audioRepo)
	http.NewAudioHandler(protected, audioUC)

	// Analytics, Circle & Goal Features
	analyticsRepo := postgres.NewAnalyticsRepository(database.DB)
	circleRepo := postgres.NewCircleRepository(database.DB)
	goalRepo := postgres.NewGoalRepository(database.DB)
	
	circleUC := usecase.NewCircleUsecase(circleRepo, analyticsRepo)
	goalUC := usecase.NewGoalUsecase(goalRepo, analyticsRepo)
	analyticsUC := usecase.NewAnalyticsUsecase(analyticsRepo, circleUC, goalUC)

	// Alphabet Learning
	alphabetRepo := postgres.NewAlphabetRepository(database.DB)
	alphabetUC := usecase.NewAlphabetUseCase(alphabetRepo)
	http.NewAlphabetHandler(protected, alphabetUC)

	// Admin Features — protected by JWT
	adminGroup := apiGroup.Group("/admin", http.JWTMiddleware(jwtConfig.Secret))
	http.NewAdminHandler(adminGroup, audioRepo, quranRepo, azkarRepo, circleUC, alphabetUC, audioUC)

	http.NewAnalyticsHandler(protected, analyticsUC)
	http.NewCircleHandler(protected, circleUC)
	http.NewGoalHandler(protected, goalUC)

	// Global Search Engine
	searchRepo := postgres.NewSearchRepository(database.DB)
	searchUC := usecase.NewSearchUseCase(searchRepo)
	http.NewSearchHandler(protected, searchUC)

	// Innovation Phase 8: Independent Spiritual Intelligence
	innovationRepo := postgres.NewInnovationRepository(database.DB)
	innovationUC := usecase.NewInnovationUsecase(innovationRepo)
	http.NewInnovationHandler(protected, innovationUC)

	// Phase 9: Transcendence Features
	transcendenceRepo := postgres.NewTranscendenceRepository(database.DB)
	transcendenceUC := usecase.NewTranscendenceUseCase(transcendenceRepo)
	http.NewTranscendenceHandler(protected, transcendenceUC)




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
