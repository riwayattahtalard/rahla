package main

import (
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/limiter"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/gofiber/fiber/v2/middleware/requestid"
	"github.com/joho/godotenv"
	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/database"
	apphttp "github.com/SafraouOussema/quarn-backend/internal/delivery/http"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/email"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/tafsir"
	"github.com/SafraouOussema/quarn-backend/internal/repository/postgres"
	"github.com/SafraouOussema/quarn-backend/internal/service/impl"
	"github.com/SafraouOussema/quarn-backend/migrations"
)

func main() {
	godotenv.Load()
	logger.InitLogger()
	database.Connect()
	// Bring the schema up to date before serving (set SKIP_MIGRATIONS=true to opt out).
	if os.Getenv("SKIP_MIGRATIONS") != "true" {
		if err := database.Migrate(database.DB, migrations.FS); err != nil {
			logger.Fatal().Err(err).Msg("database migration failed — refusing to start")
		}
	}

	// Behind a reverse proxy/tunnel (ngrok on the Pi) every request arrives from the
	// proxy's address, so rate limits would be shared by all users. When PROXY_HEADER
	// is set (e.g. X-Forwarded-For), the client IP is read from that header — but only
	// for requests coming from loopback/private addresses, so it cannot be spoofed
	// by clients that reach the server directly.
	proxyHeader := os.Getenv("PROXY_HEADER")

	app := fiber.New(fiber.Config{
		AppName:                 "Quarn Backend v1.0",
		// Fiber's default is 4 MB, which silently rejected the admin's surah
		// audio uploads (they allow up to 200 MB) before reaching the handler.
		BodyLimit: 210 << 20,
		ProxyHeader:             proxyHeader,
		EnableTrustedProxyCheck: proxyHeader != "",
		TrustedProxies:          []string{"127.0.0.0/8", "::1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"},
		EnableIPValidation:      true,
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			if ae, ok := apperror.As(err); ok {
				return c.Status(ae.Status).JSON(ae)
			}
			code := fiber.StatusInternalServerError
			if e, ok := err.(*fiber.Error); ok {
				code = e.Code
			}
			logger.Error().Err(err).
				Str("request_id", c.GetRespHeader("X-Request-ID")).
				Str("path", c.Path()).
				Msg("unhandled error")
			return c.Status(code).JSON(apperror.Internal("an unexpected error occurred"))
		},
	})

	// Panic recovery — must be first so it wraps everything.
	app.Use(recover.New(recover.Config{
		EnableStackTrace: true,
	}))

	// Attach a unique ID to every request; visible in logs and response header.
	app.Use(requestid.New())

	// Zerolog-based structured access log.
	app.Use(apphttp.RequestLogger())

	// CORS
	allowedOrigins := os.Getenv("ALLOWED_ORIGINS")
	if allowedOrigins == "" {
		allowedOrigins = "http://localhost:3000,http://localhost:8081"
	}
	app.Use(cors.New(cors.Config{
		AllowOrigins: allowedOrigins,
		AllowMethods: "GET,POST,PUT,DELETE,OPTIONS",
		AllowHeaders: "Content-Type,Authorization,X-Request-ID",
		MaxAge:       86400,
	}))

	// Global rate limiter: 60 req/min per IP
	app.Use(limiter.New(limiter.Config{
		Max:        60,
		Expiration: 1 * time.Minute,
	}))

	app.Static("/uploads", "./uploads")
	app.Static("/static", "./static")

	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"status": "healthy", "app": "Quarn API"})
	})

	apiGroup := app.Group("/api")

	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		logger.Fatal().Msg("JWT_SECRET environment variable is not set — refusing to start")
	}
	jwtConfig := authutil.JWTConfig{
		Secret:        jwtSecret,
		AccessExpiry:  24 * time.Hour,
		RefreshExpiry: 7 * 24 * time.Hour,
	}

	emailSvc := email.NewMailService(
		os.Getenv("MAILTRAP_TOKEN"),
		os.Getenv("MAILTRAP_SENDER_EMAIL"),
		os.Getenv("MAILTRAP_SENDER_NAME"),
	)
	if os.Getenv("MAILTRAP_TOKEN") == "" {
		logger.Warn().Msg("MAILTRAP_TOKEN not set — emails will not be sent")
	}

	authRepo := postgres.NewAuthRepository(database.DB)
	authSvc := impl.NewAuthService(authRepo, jwtConfig, emailSvc)

	authLimiter := limiter.New(limiter.Config{Max: 10, Expiration: 1 * time.Minute})
	apphttp.NewAuthHandler(apiGroup, authSvc, jwtConfig.Secret, authLimiter)

	// Public, registered before the JWT group (which guards everything after it).
	crashRepo := postgres.NewCrashRepository(database.DB)
	apphttp.NewCrashHandler(apiGroup, crashRepo, jwtConfig.Secret, limiter.New(limiter.Config{Max: 20, Expiration: 1 * time.Minute}))

	protected := apiGroup.Group("/", apphttp.JWTMiddleware(jwtConfig.Secret))

	azkarRepo := postgres.NewAzkarRepository(database.DB)
	azkarSvc := impl.NewAzkarService(azkarRepo)
	apphttp.NewAzkarHandler(protected, azkarSvc)

	quranRepo := postgres.NewQuranRepository(database.DB)
	quranSvc := impl.NewQuranService(quranRepo)
	apphttp.NewQuranHandler(protected, quranSvc)

	audioRepo := postgres.NewAudioRepository(database.DB)
	audioSvc := impl.NewAudioService(audioRepo)
	apphttp.NewAudioHandler(protected, audioSvc)

	analyticsRepo := postgres.NewAnalyticsRepository(database.DB)
	circleRepo := postgres.NewCircleRepository(database.DB)
	goalRepo := postgres.NewGoalRepository(database.DB)

	circleSvc := impl.NewCircleService(circleRepo, analyticsRepo)
	goalSvc := impl.NewGoalService(goalRepo, analyticsRepo)
	analyticsSvc := impl.NewAnalyticsService(analyticsRepo, circleSvc, goalSvc)

	alphabetRepo := postgres.NewAlphabetRepository(database.DB)
	alphabetSvc := impl.NewAlphabetService(alphabetRepo)
	apphttp.NewAlphabetHandler(protected, alphabetSvc)

	adminGroup := apiGroup.Group("/admin", apphttp.JWTMiddleware(jwtConfig.Secret), apphttp.AdminMiddleware(authRepo))
	apphttp.NewAdminHandler(adminGroup, audioRepo, quranRepo, azkarRepo, circleSvc, alphabetSvc, audioSvc)

	apphttp.NewAnalyticsHandler(protected, analyticsSvc)
	apphttp.NewCircleHandler(protected, circleSvc)
	apphttp.NewGoalHandler(protected, goalSvc)

	searchRepo := postgres.NewSearchRepository(database.DB)
	searchSvc := impl.NewSearchService(searchRepo)
	apphttp.NewSearchHandler(protected, searchSvc)

	innovationRepo := postgres.NewInnovationRepository(database.DB)
	innovationSvc := impl.NewInnovationService(innovationRepo)
	apphttp.NewInnovationHandler(protected, innovationSvc)

	learnRepo := postgres.NewLearnRepository(database.DB)
	learnSvc := impl.NewLearnService(learnRepo, analyticsRepo, azkarRepo, innovationSvc)
	apphttp.NewLearnHandler(protected, learnSvc)
	apphttp.NewLearnAdminHandler(adminGroup, learnSvc)

	khatmSvc := impl.NewKhatmService(postgres.NewKhatmRepository(database.DB), azkarRepo, innovationSvc)
	apphttp.NewKhatmHandler(protected, khatmSvc)
	apphttp.NewAssignmentHandler(protected, impl.NewAssignmentService(postgres.NewAssignmentRepository(database.DB)))
	// Optional self-hosted Quran speech recognition (asr/ service, compose profile "asr").
	apphttp.NewRecitationHandler(protected, os.Getenv("ASR_URL"))
	apphttp.NewCrashAdminHandler(adminGroup, crashRepo)

	transcendenceRepo := postgres.NewTranscendenceRepository(database.DB)
	transcendenceSvc := impl.NewTranscendenceService(transcendenceRepo, tafsir.NewClient())
	apphttp.NewTranscendenceHandler(protected, transcendenceSvc)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	logger.Info().Msgf("Server starting on port %s", port)

	go func() {
		if err := app.Listen(":" + port); err != nil {
			logger.Panic().Err(err).Msg("Fiber failed to start")
		}
	}()

	c := make(chan os.Signal, 1)
	signal.Notify(c, os.Interrupt, syscall.SIGTERM)
	<-c

	logger.Info().Msg("Gracefully shutting down...")
	_ = app.Shutdown()
	database.DB.Close()
	logger.Info().Msg("Shutdown complete")
}
