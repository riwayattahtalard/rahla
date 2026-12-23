package app

import (
	"context"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/authutil"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/email"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/googleauth"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/tafsir"
	"github.com/SafraouOussema/quarn-backend/internal/repository/postgres"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/SafraouOussema/quarn-backend/internal/service/impl"
	"github.com/jmoiron/sqlx"
)

// Container holds the wired services. Handlers receive services (interfaces),
// never repositories.
type Container struct {
	JWT authutil.JWTConfig
	// Ping checks the database (the /health endpoint).
	Ping func(ctx context.Context) error

	// Needed by middleware (admin check) and the public crash endpoint.
	AuthRepo domain.AuthRepository
	// Replays of the app's outbox (Idempotency-Key).
	Idempotency domain.IdempotencyRepository
	CrashRepo   domain.CrashRepository

	Auth          service.AuthService
	Azkar         service.AzkarService
	Quran         service.QuranService
	Audio         service.AudioService
	Alphabet      service.AlphabetService
	Circle        service.CircleService
	Goal          service.GoalService
	Analytics     service.AnalyticsService
	Search        service.SearchService
	Innovation    service.InnovationService
	Transcendence service.TranscendenceService
	Learn         service.LearnService
	Khatm         service.KhatmService
	Assignment    service.AssignmentService
	Season        service.SeasonService
	CircleKhatm   service.CircleKhatmService
	Kids          service.KidsService
	Progress      service.ProgressService
	Insights      service.InsightsService
	Export        service.ExportService
	Moderation    service.ModerationService
	Story         service.StoryService
	Hadith        service.HadithService
}

func NewContainer(db *sqlx.DB, cfg Config) *Container {
	jwt := authutil.JWTConfig{Secret: cfg.JWTSecret, AccessExpiry: time.Hour, RefreshExpiry: 7 * 24 * time.Hour}

	// Repositories
	authRepo := postgres.NewAuthRepository(db)
	azkarRepo := postgres.NewAzkarRepository(db)
	quranRepo := postgres.NewQuranRepository(db)
	audioRepo := postgres.NewAudioRepository(db)
	analyticsRepo := postgres.NewAnalyticsRepository(db)
	circleRepo := postgres.NewCircleRepository(db)
	goalRepo := postgres.NewGoalRepository(db)

	// Services, in dependency order
	c := &Container{JWT: jwt, Ping: db.PingContext, AuthRepo: authRepo, CrashRepo: postgres.NewCrashRepository(db),
		Idempotency: postgres.NewIdempotencyRepository(db)}
	var authOpts []impl.AuthOption
	if google := googleauth.New(cfg.GoogleClientIDs, googleauth.GoogleCertsURL); google != nil {
		authOpts = append(authOpts, impl.WithGoogleSignIn(google))
	}
	c.Auth = impl.NewAuthService(authRepo, jwt, email.NewMailService(cfg.MailtrapToken, cfg.MailtrapSenderEmail, cfg.MailtrapSenderName), authOpts...)
	// One tafsir client: its cache serves the reader and the offline downloads.
	tafsirClient := tafsir.NewClient()
	c.Quran = impl.NewQuranService(quranRepo, tafsirClient)
	c.Audio = impl.NewAudioService(audioRepo)
	c.Alphabet = impl.NewAlphabetService(postgres.NewAlphabetRepository(db))
	c.Circle = impl.NewCircleService(circleRepo, analyticsRepo)
	c.Goal = impl.NewGoalService(goalRepo, analyticsRepo)
	c.Transcendence = impl.NewTranscendenceService(postgres.NewTranscendenceRepository(db), tafsirClient)
	c.Progress = impl.NewProgressService(postgres.NewProgressRepository(db))
	c.Analytics = impl.NewAnalyticsService(analyticsRepo, c.Circle, c.Goal, c.Transcendence, c.Progress)
	c.Azkar = impl.NewAzkarService(azkarRepo, c.Analytics)
	c.Search = impl.NewSearchService(postgres.NewSearchRepository(db))
	c.Innovation = impl.NewInnovationService(postgres.NewInnovationRepository(db))
	c.Learn = impl.NewLearnService(postgres.NewLearnRepository(db), c.Analytics, azkarRepo, c.Innovation)
	c.Khatm = impl.NewKhatmService(postgres.NewKhatmRepository(db), azkarRepo, c.Innovation)
	c.Assignment = impl.NewAssignmentService(postgres.NewAssignmentRepository(db), circleRepo)
	c.CircleKhatm = impl.NewCircleKhatmService(postgres.NewCircleKhatmRepository(db), circleRepo)
	c.Season = impl.NewSeasonService(postgres.NewSeasonRepository(db))
	c.Kids = impl.NewKidsService(postgres.NewKidsRepository(db))
	c.Insights = impl.NewInsightsService(postgres.NewInsightsRepository(db))
	c.Export = impl.NewExportService(postgres.NewExportRepository(db))
	c.Moderation = impl.NewModerationService(postgres.NewModerationRepository(db), circleRepo)
	c.Story = impl.NewStoryService(postgres.NewStoryRepository(db))
	c.Hadith = impl.NewHadithService(postgres.NewHadithRepository(db))
	return c
}
