package services

import (
	"context"
	"errors"
	"time"

	"chineselearn/backend/internal/domain"
	"chineselearn/backend/internal/ports"
)

type SubmitReviewInput struct {
	CardID         int64
	ClientReviewID string
	Rating         domain.Rating
	ReviewedAt     time.Time
	DurationMS     *int
	AudioPlayed    bool
}

// SubmitReview registra un repaso: aplica FSRS y guarda review y card en una
// misma transacción (D11). Es idempotente por client_review_id: un reintento
// no duplica la fila ni vuelve a mover el intervalo.
type SubmitReview struct {
	Cards     ports.CardRepository
	Reviews   ports.ReviewRepository
	Scheduler ports.Scheduler
	Tx        ports.Transactor
	Clock     ports.Clock
}

func (s SubmitReview) Execute(ctx context.Context, in SubmitReviewInput) (domain.Card, error) {
	if in.ClientReviewID == "" {
		return domain.Card{}, domain.ErrMissingClientReviewID
	}
	if in.Rating < domain.RatingAgain || in.Rating > domain.RatingEasy {
		return domain.Card{}, domain.ErrInvalidRating
	}
	reviewedAt := in.ReviewedAt
	if reviewedAt.IsZero() {
		reviewedAt = s.Clock.Now()
	}
	reviewedAt = reviewedAt.UTC()

	var updated domain.Card
	err := s.Tx.WithinTx(ctx, func(txCtx context.Context) error {
		card, err := s.Cards.GetByIDForUpdate(txCtx, in.CardID)
		if err != nil {
			return err
		}
		exists, err := s.Reviews.ExistsByClientID(txCtx, in.ClientReviewID)
		if err != nil {
			return err
		}
		if exists {
			return domain.ErrDuplicateReview
		}

		newCard, log, err := s.Scheduler.Review(card, reviewedAt, in.Rating)
		if err != nil {
			return err
		}

		prevState := card.State
		elapsedDays := log.ElapsedDays
		scheduledDays := log.ScheduledDays
		review := domain.Review{
			CardID:         card.ID,
			ClientReviewID: in.ClientReviewID,
			Rating:         in.Rating,
			ReviewedAt:     reviewedAt,
			ElapsedDays:    &elapsedDays,
			ScheduledDays:  &scheduledDays,
			DurationMS:     in.DurationMS,
			AudioPlayed:    in.AudioPlayed,
			PrevState:      &prevState,
			PrevStability:  card.Stability,
			PrevDifficulty: card.Difficulty,
		}
		if err := s.Reviews.Insert(txCtx, review); err != nil {
			return err
		}
		if err := s.Cards.Update(txCtx, newCard); err != nil {
			return err
		}
		updated = newCard
		return nil
	})
	if errors.Is(err, domain.ErrDuplicateReview) {
		return s.Cards.GetByID(ctx, in.CardID)
	}
	if err != nil {
		return domain.Card{}, err
	}
	return updated, nil
}
