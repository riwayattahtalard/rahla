package postgres

import (
	"database/sql"
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type seasonRepository struct {
	db *sqlx.DB
}

func NewSeasonRepository(db *sqlx.DB) domain.SeasonRepository {
	return &seasonRepository{db: db}
}

const monthStartColumns = `country_code, hijri_year, hijri_month, to_char(starts_on, 'YYYY-MM-DD') AS starts_on, note, updated_at`

func (r *seasonRepository) MonthStarts(country string, since time.Time) ([]domain.HijriMonthStart, error) {
	list := []domain.HijriMonthStart{}
	err := r.db.Select(&list, `SELECT `+monthStartColumns+` FROM hijri_month_starts
		WHERE country_code IN ($1, '*') AND starts_on >= $2
		ORDER BY starts_on, country_code`, country, since)
	if err != nil {
		return nil, fmt.Errorf("month starts: %w", err)
	}
	return list, nil
}

func (r *seasonRepository) AllMonthStarts() ([]domain.HijriMonthStart, error) {
	list := []domain.HijriMonthStart{}
	err := r.db.Select(&list, `SELECT `+monthStartColumns+` FROM hijri_month_starts
		ORDER BY starts_on DESC, country_code LIMIT 500`)
	return list, err
}

func (r *seasonRepository) UpsertMonthStart(m *domain.HijriMonthStart) error {
	_, err := r.db.Exec(`INSERT INTO hijri_month_starts (country_code, hijri_year, hijri_month, starts_on, note)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (country_code, hijri_year, hijri_month) DO UPDATE SET
			starts_on = EXCLUDED.starts_on, note = EXCLUDED.note, updated_at = NOW()`,
		m.CountryCode, m.HijriYear, m.HijriMonth, m.StartsOn, m.Note)
	return err
}

func (r *seasonRepository) DeleteMonthStart(country string, year, month int) error {
	_, err := r.db.Exec(`DELETE FROM hijri_month_starts WHERE country_code = $1 AND hijri_year = $2 AND hijri_month = $3`,
		country, year, month)
	return err
}

func (r *seasonRepository) ZakatFitr(country string) (*domain.ZakatFitr, error) {
	var z domain.ZakatFitr
	err := r.db.Get(&z, `SELECT country_code, amount, currency, source, hijri_year, updated_at
		FROM zakat_fitr WHERE country_code = $1`, country)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("zakat al-fitr: %w", err)
	}
	return &z, nil
}

func (r *seasonRepository) AllZakatFitr() ([]domain.ZakatFitr, error) {
	list := []domain.ZakatFitr{}
	err := r.db.Select(&list, `SELECT country_code, amount, currency, source, hijri_year, updated_at
		FROM zakat_fitr ORDER BY country_code`)
	return list, err
}

func (r *seasonRepository) UpsertZakatFitr(z *domain.ZakatFitr) error {
	_, err := r.db.Exec(`INSERT INTO zakat_fitr (country_code, amount, currency, source, hijri_year)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (country_code) DO UPDATE SET
			amount = EXCLUDED.amount, currency = EXCLUDED.currency, source = EXCLUDED.source,
			hijri_year = EXCLUDED.hijri_year, updated_at = NOW()`,
		z.CountryCode, z.Amount, z.Currency, z.Source, z.HijriYear)
	return err
}

func (r *seasonRepository) DeleteZakatFitr(country string) error {
	_, err := r.db.Exec(`DELETE FROM zakat_fitr WHERE country_code = $1`, country)
	return err
}

const announcementColumns = `id, title, body, lang, country_code, starts_at, ends_at, created_at`

func (r *seasonRepository) ActiveAnnouncements(country, lang string, afterID int, now time.Time, limit int) ([]domain.Announcement, error) {
	list := []domain.Announcement{}
	err := r.db.Select(&list, `SELECT `+announcementColumns+` FROM announcements
		WHERE id > $1 AND starts_at <= $2 AND (ends_at IS NULL OR ends_at > $2)
		  AND (country_code = '' OR country_code = $3)
		  AND (lang = '' OR lang = $4)
		ORDER BY id LIMIT $5`, afterID, now, country, lang, limit)
	if err != nil {
		return nil, fmt.Errorf("announcements: %w", err)
	}
	return list, nil
}

func (r *seasonRepository) ListAnnouncements(limit int) ([]domain.Announcement, error) {
	list := []domain.Announcement{}
	err := r.db.Select(&list, `SELECT `+announcementColumns+` FROM announcements ORDER BY id DESC LIMIT $1`, limit)
	return list, err
}

func (r *seasonRepository) CreateAnnouncement(a *domain.Announcement, createdBy string) error {
	var by any
	if createdBy != "" {
		by = createdBy
	}
	return r.db.QueryRow(`INSERT INTO announcements (title, body, lang, country_code, starts_at, ends_at, created_by)
		VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, created_at`,
		a.Title, a.Body, a.Lang, a.CountryCode, a.StartsAt, a.EndsAt, by).Scan(&a.ID, &a.CreatedAt)
}

func (r *seasonRepository) DeleteAnnouncement(id int) error {
	_, err := r.db.Exec(`DELETE FROM announcements WHERE id = $1`, id)
	return err
}
