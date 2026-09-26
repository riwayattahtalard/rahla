package postgres

import (
	"context"
	"database/sql"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type azkarRepository struct {
	db *sqlx.DB
}

func NewAzkarRepository(db *sqlx.DB) domain.AzkarRepository {
	return &azkarRepository{db: db}
}

func (r *azkarRepository) GetCategoriesWithItems() ([]domain.AzkarCategory, error) {
	query := `
		SELECT c.id, c.name_en, c.name_ar, c.icon, c.section_name,
			   i.id, i.text_ar, i.text_en, i.reference, i.target_count,
			   s.id, s.text_ar, s.text_en, s.order_index
		FROM azkar_categories c
		LEFT JOIN azkar_items i ON c.id = i.category_id
		LEFT JOIN azkar_steps s ON i.id = s.azkar_item_id
		ORDER BY c.id, i.id, s.order_index
	`
	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	// Use pointers for assembly to avoid copying issues
	catMap := make(map[string]*domain.AzkarCategory)
	itemMap := make(map[int]*domain.AzkarItem)
	var catOrder []string

	for rows.Next() {
		var cID, cEn, cAr, cIcon, cSection sql.NullString
		var iID, iTarget sql.NullInt64
		var iAr, iEn, iRef sql.NullString
		var sID, sOrder sql.NullInt64
		var sAr, sEn sql.NullString

		if err := rows.Scan(&cID, &cEn, &cAr, &cIcon, &cSection, &iID, &iAr, &iEn, &iRef, &iTarget, &sID, &sAr, &sEn, &sOrder); err != nil {
			return nil, err
		}

		cat, ok := catMap[cID.String]
		if !ok {
			cat = &domain.AzkarCategory{
				ID:          cID.String,
				NameEn:      cEn.String,
				NameAr:      cAr.String,
				Icon:        cIcon.String,
				SectionName: cSection.String,
				Items:       []domain.AzkarItem{},
			}
			catMap[cID.String] = cat
			catOrder = append(catOrder, cID.String)
		}

		if iID.Valid {
			itemID := int(iID.Int64)
			if _, seen := itemMap[itemID]; !seen {
				item := &domain.AzkarItem{
					ID:          itemID,
					CategoryID:  cID.String,
					TextAr:      iAr.String,
					TextEn:      iEn.String,
					Reference:   iRef.String,
					TargetCount: int(iTarget.Int64),
					Steps:       []domain.AzkarStep{},
				}
				itemMap[itemID] = item
				cat.Items = append(cat.Items, *item)
			}

			if sID.Valid {
				// We need to update the item inside cat.Items
				// Since cat.Items is a slice of structs, we find the index
				for idx := range cat.Items {
					if cat.Items[idx].ID == itemID {
						cat.Items[idx].Steps = append(cat.Items[idx].Steps, domain.AzkarStep{
							ID:         int(sID.Int64),
							TextAr:     sAr.String,
							TextEn:     sEn.String,
							OrderIndex: int(sOrder.Int64),
						})
						break
					}
				}
			}
		}
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}
	result := make([]domain.AzkarCategory, 0, len(catOrder))
	for _, id := range catOrder {
		result = append(result, *catMap[id])
	}
	return result, nil
}

func (r *azkarRepository) GetStreak(userID string) (*domain.UserStreak, error) {
	streak := &domain.UserStreak{UserID: userID}
	query := `SELECT current_streak, last_completed_date, longest_streak FROM user_streaks WHERE user_id = $1`
	err := r.db.QueryRow(query, userID).Scan(&streak.CurrentStreak, &streak.LastCompletedDate, &streak.LongestStreak)
	if err == sql.ErrNoRows {
		return streak, nil // Return empty streak
	}
	return streak, err
}

func (r *azkarRepository) UpdateProgress(userID string, date time.Time) (*domain.UserStreak, error) {
	tx, err := r.db.Begin()
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	// 1. Update daily stats
	dateStr := date.Format("2006-01-02")
	_, err = tx.Exec(`
		INSERT INTO user_daily_stats (user_id, date, completed_count)
		VALUES ($1, $2, 1)
		ON CONFLICT (user_id, date) DO UPDATE 
		SET completed_count = user_daily_stats.completed_count + 1
	`, userID, dateStr)
	if err != nil {
		return nil, err
	}

	// 2. Fetch current streak
	var currentStreak, longestStreak int
	var lastDate sql.NullTime
	err = tx.QueryRow(`SELECT current_streak, last_completed_date, longest_streak FROM user_streaks WHERE user_id = $1`, userID).
		Scan(&currentStreak, &lastDate, &longestStreak)

	if err == sql.ErrNoRows {
		// New record
		currentStreak = 1
		longestStreak = 1
		_, err = tx.Exec(`INSERT INTO user_streaks (user_id, current_streak, last_completed_date, longest_streak) VALUES ($1, 1, $2, 1)`, userID, dateStr)
	} else {
		// Calculate logic
		if lastDate.Valid {
			lastDateStr := lastDate.Time.Format("2006-01-02")
			if lastDateStr == dateStr {
				// Already completed today, streak remains same
			} else {
				yesterday := date.AddDate(0, 0, -1).Format("2006-01-02")
				if lastDateStr == yesterday {
					currentStreak++
				} else {
					currentStreak = 1
				}
				if currentStreak > longestStreak {
					longestStreak = currentStreak
				}
				_, err = tx.Exec(`UPDATE user_streaks SET current_streak = $1, last_completed_date = $2, longest_streak = $3, updated_at = NOW() WHERE user_id = $4`,
					currentStreak, dateStr, longestStreak, userID)
			}
		} else {
			currentStreak = 1
			longestStreak = 1
			_, err = tx.Exec(`UPDATE user_streaks SET current_streak = 1, last_completed_date = $1, longest_streak = 1, updated_at = NOW() WHERE user_id = $2`,
				dateStr, userID)
		}
	}

	if err != nil {
		return nil, err
	}

	err = tx.Commit()
	if err != nil {
		return nil, err
	}

	streak := &domain.UserStreak{
		UserID:              userID,
		CurrentStreak:       currentStreak,
		LongestStreak:       longestStreak,
		AchievementUnlocked: currentStreak > 0 && currentStreak%7 == 0,
	}
	if lastDate.Valid {
		t := lastDate.Time
		streak.LastCompletedDate = &t
	}

	return streak, nil
}

func (r *azkarRepository) ToggleFavorite(userID string, azkarID string) (bool, error) {
	var exists bool
	err := r.db.QueryRowContext(context.Background(), "SELECT EXISTS(SELECT 1 FROM user_favorites WHERE user_id = $1 AND azkar_id = $2)", userID, azkarID).Scan(&exists)
	if err != nil {
		return false, err
	}

	if exists {
		_, err = r.db.ExecContext(context.Background(), "DELETE FROM user_favorites WHERE user_id = $1 AND azkar_id = $2", userID, azkarID)
		return false, err
	}

	_, err = r.db.ExecContext(context.Background(), "INSERT INTO user_favorites (user_id, azkar_id) VALUES ($1, $2)", userID, azkarID)
	return true, err
}

func (r *azkarRepository) GetFavorites(userID string) ([]string, error) {
	rows, err := r.db.QueryContext(context.Background(), "SELECT azkar_id FROM user_favorites WHERE user_id = $1", userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var favs []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		favs = append(favs, id)
	}
	return favs, rows.Err()
}

func (r *azkarRepository) UpdateFavoriteProgress(userID string, azkarID string, index int) error {
	_, err := r.db.ExecContext(context.Background(), "UPDATE user_favorites SET last_index = $1 WHERE user_id = $2 AND azkar_id = $3", index, userID, azkarID)
	return err
}

func (r *azkarRepository) GetFavoriteLastIndex(userID string, azkarID string) (int, error) {
	var index int
	err := r.db.QueryRowContext(context.Background(), "SELECT last_index FROM user_favorites WHERE user_id = $1 AND azkar_id = $2", userID, azkarID).Scan(&index)
	if err == sql.ErrNoRows {
		return 0, nil
	}
	return index, err
}

func (r *azkarRepository) CreateItem(i *domain.AzkarItem) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	query := `INSERT INTO azkar_items (category_id, text_ar, text_en, reference, target_count) VALUES ($1, $2, $3, $4, $5) RETURNING id`
	err = tx.QueryRow(query, i.CategoryID, i.TextAr, i.TextEn, i.Reference, i.TargetCount).Scan(&i.ID)
	if err != nil {
		return err
	}

	for idx, step := range i.Steps {
		_, err = tx.Exec(`INSERT INTO azkar_steps (azkar_item_id, text_ar, text_en, order_index) VALUES ($1, $2, $3, $4)`,
			i.ID, step.TextAr, step.TextEn, idx)
		if err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *azkarRepository) GetAllItems() ([]domain.AzkarItem, error) {
	query := `
		SELECT i.id, i.category_id, i.text_ar, i.text_en, i.reference, i.target_count,
			   s.id, s.text_ar, s.text_en, s.order_index
		FROM azkar_items i
		LEFT JOIN azkar_steps s ON i.id = s.azkar_item_id
		ORDER BY i.category_id, i.id, s.order_index
	`
	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	itemsMap := make(map[int]*domain.AzkarItem)
	var keys []int // To maintain order

	for rows.Next() {
		var iID, iTarget, sID, sOrder sql.NullInt64
		var iCat, iAr, iEn, iRef, sAr, sEn sql.NullString

		if err := rows.Scan(&iID, &iCat, &iAr, &iEn, &iRef, &iTarget, &sID, &sAr, &sEn, &sOrder); err != nil {
			return nil, err
		}

		itemID := int(iID.Int64)
		item, ok := itemsMap[itemID]
		if !ok {
			item = &domain.AzkarItem{
				ID:          itemID,
				CategoryID:  iCat.String,
				TextAr:      iAr.String,
				TextEn:      iEn.String,
				Reference:   iRef.String,
				TargetCount: int(iTarget.Int64),
				Steps:       []domain.AzkarStep{},
			}
			itemsMap[itemID] = item
			keys = append(keys, itemID)
		}

		if sID.Valid {
			item.Steps = append(item.Steps, domain.AzkarStep{
				ID:         int(sID.Int64),
				TextAr:     sAr.String,
				TextEn:     sEn.String,
				OrderIndex: int(sOrder.Int64),
			})
		}
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}
	result := make([]domain.AzkarItem, len(keys))
	for i, k := range keys {
		result[i] = *itemsMap[k]
	}
	return result, nil
}

func (r *azkarRepository) GetItemByID(id int) (*domain.AzkarItem, error) {
	var i domain.AzkarItem
	err := r.db.QueryRow("SELECT id, category_id, text_ar, text_en, reference, target_count FROM azkar_items WHERE id = $1", id).
		Scan(&i.ID, &i.CategoryID, &i.TextAr, &i.TextEn, &i.Reference, &i.TargetCount)
	if err != nil {
		return nil, err
	}
	return &i, nil
}

func (r *azkarRepository) UpdateItem(i *domain.AzkarItem) error {
	query := `
		UPDATE azkar_items 
		SET category_id = $1, text_ar = $2, text_en = $3, reference = $4, target_count = $5
		WHERE id = $6
	`
	_, err := r.db.Exec(query, i.CategoryID, i.TextAr, i.TextEn, i.Reference, i.TargetCount, i.ID)
	return err
}

func (r *azkarRepository) DeleteItem(id int) error {
	_, err := r.db.Exec("DELETE FROM azkar_items WHERE id = $1", id)
	return err
}

func (r *azkarRepository) CreateCategory(c *domain.AzkarCategory) error {
	query := `
		INSERT INTO azkar_categories (id, name_en, name_ar, icon, section_name)
		VALUES ($1, $2, $3, $4, $5)
	`
	_, err := r.db.Exec(query, c.ID, c.NameEn, c.NameAr, c.Icon, c.SectionName)
	return err
}
