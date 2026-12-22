package postgres

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5/pgconn"

	"chineselearn/backend/internal/domain"
)

func (s *Store) ExistsByClientID(ctx context.Context, clientReviewID string) (bool, error) {
	var exists bool
	err := s.conn(ctx).QueryRow(ctx,
		`select exists(select 1 from review where client_review_id = $1::uuid)`, clientReviewID).Scan(&exists)
	return exists, err
}

func (s *Store) Insert(ctx context.Context, r domain.Review) error {
	err := s.conn(ctx).QueryRow(ctx, `
		insert into review (card_id, client_review_id, rating, reviewed_at, elapsed_days, scheduled_days,
		                    duration_ms, audio_played, prev_state, prev_stability, prev_difficulty)
		values ($1, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		returning id`,
		r.CardID, r.ClientReviewID, int16(r.Rating), r.ReviewedAt.UTC(),
		nullInt(r.ElapsedDays), nullInt(r.ScheduledDays), nullInt(r.DurationMS), r.AudioPlayed,
		nullState(r.PrevState), nullFloat(r.PrevStability), nullFloat(r.PrevDifficulty)).Scan(&r.ID)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return domain.ErrDuplicateReview
		}
		return err
	}
	return nil
}
