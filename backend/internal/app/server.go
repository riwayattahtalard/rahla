package app

import (
	"context"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	apphttp "github.com/SafraouOussema/quarn-backend/internal/delivery/http"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/helmet"
	"github.com/gofiber/fiber/v2/middleware/limiter"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/gofiber/fiber/v2/middleware/requestid"
)

// errorHandler turns apperrors into their status + JSON body and hides every
// other error behind a generic 500 (logged with the request id).
func errorHandler(c *fiber.Ctx, err error) error {
	if ae, ok := apperror.As(err); ok {
		return c.Status(ae.Status).JSON(ae)
	}
	code := fiber.StatusInternalServerError
	if e, ok := err.(*fiber.Error); ok {
		code = e.Code
	}
	if code >= 500 {
		logger.Error().Err(err).
			Str("request_id", c.GetRespHeader("X-Request-ID")).
			Str("path", c.Path()).
			Msg("unhandled error")
		return c.Status(code).JSON(apperror.Internal("an unexpected error occurred"))
	}
	return c.Status(code).JSON(apperror.New(code, "HTTP_ERROR", err.Error()))
}

// defaultBodyLimit fits every JSON request (a 300-ayah review session is
// well under it).
const defaultBodyLimit = 2 << 20

// rateLimited is the JSON answer of every limiter (the app shows the message).
func rateLimited(c *fiber.Ctx) error {
	return apperror.New(fiber.StatusTooManyRequests, "RATE_LIMITED", "too many requests, please try again in a minute")
}

// perMinute limits requests per client IP.
func perMinute(n int) fiber.Handler {
	return limiter.New(limiter.Config{Max: n, Expiration: time.Minute, LimitReached: rateLimited})
}

// perUserPerMinute limits each signed-in user, whatever their IP: many users
// share one address behind a mobile operator's NAT. Runs after JWTMiddleware.
func perUserPerMinute(n int) fiber.Handler {
	return limiter.New(limiter.Config{
		Max: n, Expiration: time.Minute, LimitReached: rateLimited,
		KeyGenerator: func(c *fiber.Ctx) string {
			if id, ok := c.Locals("userID").(string); ok && id != "" {
				return "u:" + id
			}
			return c.IP()
		},
	})
}

// NewServer builds the Fiber app: middleware, then routes.
func NewServer(cfg Config, c *Container) *fiber.App {
	app := fiber.New(fiber.Config{
		AppName: "Quarn API",
		// Bodies over BodyLimit are streamed instead of loaded, so the few
		// routes that take more (uploads) can, and BodySizeLimit refuses them
		// everywhere else before anything is read.
		BodyLimit:                    defaultBodyLimit,
		StreamRequestBody:            true,
		DisablePreParseMultipartForm: true,
		// Behind a tunnel (ngrok on the Pi) every request comes from the proxy:
		// read the client IP from ProxyHeader, but only when the request comes
		// from a loopback/private address, so it can't be spoofed.
		ProxyHeader:             cfg.ProxyHeader,
		EnableTrustedProxyCheck: cfg.ProxyHeader != "",
		TrustedProxies:          []string{"127.0.0.0/8", "::1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"},
		EnableIPValidation:      true,
		ErrorHandler:            errorHandler,
		// A client that sends its request slowly, or never, must not hold a
		// connection for ever (slowloris). Uploads of a whole surah fit in
		// ReadTimeout; a 100 MB recitation download may take longer than
		// WriteTimeout on a slow network, so writes are left unbounded and
		// idle connections are closed instead.
		ReadTimeout: 2 * time.Minute,
		IdleTimeout: 2 * time.Minute,
	})

	app.Use(recover.New(recover.Config{EnableStackTrace: true})) // first: wraps everything
	// Security headers on every answer. On the Pi nothing sits in front of the
	// API (Tailscale Funnel terminates TLS and forwards as is), so they must
	// come from here. HSTS is left to the TLS terminator.
	app.Use(helmet.New(helmet.Config{
		XSSProtection:             "0", // obsolete header, browsers ignore or misuse it
		ContentTypeNosniff:        "nosniff",
		XFrameOptions:             "DENY",
		ReferrerPolicy:            "strict-origin-when-cross-origin",
		CrossOriginEmbedderPolicy: "unsafe-none", // audio must stay embeddable by the admin panel
		CrossOriginResourcePolicy: "cross-origin",
		ContentSecurityPolicy:     "default-src 'none'; frame-ancestors 'none'",
	}))
	app.Use(requestid.New())
	app.Use(apphttp.RequestLogger())
	app.Use(apphttp.BodySizeLimit(defaultBodyLimit, map[string]int{
		"/api/recitation/transcribe": 11 << 20,  // recordings up to 10 MB
		"/api/admin/audio/upload":    210 << 20, // whole-surah recordings
		"/api/admin/stories/upload":  61 << 20,  // story pictures and narrations (60 MB)
	}))
	app.Use(cors.New(cors.Config{
		AllowOrigins: cfg.AllowedOrigins,
		AllowMethods: "GET,POST,PUT,DELETE,OPTIONS",
		AllowHeaders: "Content-Type,Authorization,X-Request-ID",
		MaxAge:       86400,
	}))
	// Recitations and uploaded audio, before the rate limit: a surah is one
	// long download, not an API call. Byte ranges let players seek and resume
	// (iOS requires them). In production Caddy serves these straight from disk.
	app.Static("/static", "./static", fiber.Static{ByteRange: true, MaxAge: 30 * 24 * 3600})
	app.Static("/uploads", "./uploads", fiber.Static{ByteRange: true, MaxAge: 24 * 3600})

	// A flood guard per IP, generous: a whole NAT can sit behind one address.
	// Signed-in users get their own budget below.
	app.Use(perMinute(600))
	// Healthy only when the database answers: the container healthcheck and
	// uptime monitors then see a real outage, not just a running process.
	app.Get("/health", func(ctx *fiber.Ctx) error {
		pingCtx, cancel := context.WithTimeout(ctx.UserContext(), 2*time.Second)
		defer cancel()
		if err := c.Ping(pingCtx); err != nil {
			logger.Error().Err(err).Msg("health: database unreachable")
			return ctx.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"status": "unhealthy", "database": "unreachable"})
		}
		return ctx.JSON(fiber.Map{"status": "healthy", "app": "Quarn API"})
	})

	registerRoutes(app.Group("/api"), cfg, c)
	serveAssetLinks(app, cfg.AndroidCertFingerprints)
	// Last: the web app answers only what no route above did.
	if cfg.WebDir != "" {
		serveWebApp(app, cfg.WebDir)
	}
	return app
}

// registerRoutes wires every handler. Order matters: the JWT group applies to
// all /api routes registered AFTER it, so public routes come first.
func registerRoutes(api fiber.Router, cfg Config, c *Container) {
	secret := c.JWT.Secret

	// Public
	apphttp.NewAuthHandler(api, c.Auth, secret, perMinute)
	apphttp.NewCrashHandler(api, c.CrashRepo, secret, perMinute(20))
	apphttp.NewGeoHandler(api, perMinute(60))

	// Content, open to guests and personalised for signed-in users. Must come
	// before the JWT group (see the order note above).
	public := api.Group("", apphttp.OptionalJWT(secret), perUserPerMinute(180))
	apphttp.NewQuranContentHandler(public, c.Quran)
	apphttp.NewAzkarPublicHandler(public, c.Azkar)
	apphttp.NewAudioHandler(public, c.Audio)
	apphttp.NewSearchHandler(public, c.Search)
	apphttp.NewTranscendencePublicHandler(public, c.Transcendence)
	apphttp.NewStoryHandler(public, c.Story)
	apphttp.NewHadithHandler(public, c.Hadith)
	apphttp.NewSeasonHandler(public, c.Season)

	// Authenticated users
	protected := api.Group("/", apphttp.JWTMiddleware(secret), perUserPerMinute(180), apphttp.Idempotency(c.Idempotency))
	apphttp.NewAzkarHandler(protected, c.Azkar)
	apphttp.NewQuranHandler(protected, c.Quran)
	apphttp.NewAlphabetHandler(protected, c.Alphabet)
	apphttp.NewAnalyticsHandler(protected, c.Analytics)
	apphttp.NewCircleHandler(protected, c.Circle)
	apphttp.NewModerationHandler(protected, c.Moderation)
	apphttp.NewGoalHandler(protected, c.Goal)
	apphttp.NewInnovationHandler(protected, c.Innovation)
	apphttp.NewTranscendenceHandler(protected, c.Transcendence)
	apphttp.NewLearnHandler(protected, c.Learn)
	apphttp.NewKhatmHandler(protected, c.Khatm)
	apphttp.NewAssignmentHandler(protected, c.Assignment)
	apphttp.NewCircleKhatmHandler(protected, c.CircleKhatm)
	apphttp.NewKidsHandler(protected, c.Kids)
	apphttp.NewProgressHandler(protected, c.Progress)
	apphttp.NewAccountHandler(protected, c.Export, perMinute(3))              // heavy: a few exports per minute
	apphttp.NewRecitationHandler(protected, cfg.ASRURL, perUserPerMinute(12)) // CPU-heavy: a dozen recordings a minute

	// Admins
	admin := api.Group("/admin", apphttp.JWTMiddleware(secret), apphttp.AdminMiddleware(c.AuthRepo))
	apphttp.NewAdminHandler(admin, c.Quran, c.Azkar, c.Audio, c.Circle, c.Alphabet)
	apphttp.NewLearnAdminHandler(admin, c.Learn)
	apphttp.NewCrashAdminHandler(admin, c.CrashRepo)
	apphttp.NewAnalyticsAdminHandler(admin, c.Analytics)
	apphttp.NewModerationAdminHandler(admin, c.Moderation)
	apphttp.NewInsightsAdminHandler(admin, c.Insights)
	apphttp.NewStoryAdminHandler(admin, c.Story)
	apphttp.NewHadithAdminHandler(admin, c.Hadith)
	apphttp.NewSeasonAdminHandler(admin, c.Season)
}
