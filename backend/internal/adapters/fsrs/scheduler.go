// Package fsrs adapta go-fsrs v4 (FSRS-6) al puerto ports.Scheduler.
package fsrs

import (
	"time"

	gofsrs "github.com/open-spaced-repetition/go-fsrs/v4"

	"chineselearn/backend/internal/domain"
)

// Scheduler implementa ports.Scheduler con go-fsrs v4.
type Scheduler struct {
	fsrs *gofsrs.FSRS
}

// NewScheduler crea el planificador con la retención objetivo de D7 (0,90).
func NewScheduler(requestRetention float64) *Scheduler {
	params := gofsrs.DefaultParam()
	params.RequestRetention = requestRetention
	return &Scheduler{fsrs: gofsrs.NewFSRS(params)}
}

func (s *Scheduler) Review(card domain.Card, now time.Time, rating domain.Rating) (domain.Card, domain.ReviewLog, error) {
	in := toFSRSCard(card)
	info, err := s.fsrs.Next(in, now, gofsrs.Rating(rating))
	if err != nil {
		return domain.Card{}, domain.ReviewLog{}, err
	}
	return fromFSRSCard(info.Card, card), toReviewLog(info.Card, info.ReviewLog, card.LastReview, now, rating), nil
}

// toFSRSCard traduce la tarjeta de la base al formato de go-fsrs. La base usa
// state 1..3 (learning, review, relearning); una tarjeta nunca repasada se
// guarda con state 1, pero para go-fsrs está en New (0) y así aplica los pasos
// de aprendizaje.
func toFSRSCard(card domain.Card) gofsrs.Card {
	c := gofsrs.Card{
		Due:    card.Due,
		Reps:   uint64(card.Reps),
		Lapses: uint64(card.Lapses),
		State:  gofsrs.State(card.State),
	}
	if card.Step != nil {
		c.RemainingSteps = *card.Step
	}
	if card.Stability != nil {
		c.Stability = *card.Stability
	}
	if card.Difficulty != nil {
		c.Difficulty = *card.Difficulty
	}
	if card.LastReview != nil {
		c.LastReview = *card.LastReview
	}
	if card.Reps == 0 && card.LastReview == nil {
		c.State = gofsrs.New
		c.RemainingSteps = 0
		c.Stability = 0
		c.Difficulty = 0
	}
	return c
}

func fromFSRSCard(c gofsrs.Card, original domain.Card) domain.Card {
	stability := c.Stability
	difficulty := c.Difficulty
	step := c.RemainingSteps
	lastReview := c.LastReview

	return domain.Card{
		ID:         original.ID,
		WordID:     original.WordID,
		Direction:  original.Direction,
		State:      domain.State(c.State),
		Step:       &step,
		Stability:  &stability,
		Difficulty: &difficulty,
		Due:        c.Due,
		LastReview: &lastReview,
		Reps:       int(c.Reps),
		Lapses:     int(c.Lapses),
		Suspended:  original.Suspended,
	}
}

// toReviewLog arma la fila de historial. El ReviewLog de go-fsrs guarda el
// estado anterior de la tarjeta; los días programados y la memoria nuevos
// salen de la tarjeta resultante.
func toReviewLog(next gofsrs.Card, log gofsrs.ReviewLog, lastReview *time.Time, now time.Time, rating domain.Rating) domain.ReviewLog {
	elapsed := 0
	if lastReview != nil {
		l := lastReview.UTC()
		n := now.UTC()
		day1 := time.Date(l.Year(), l.Month(), l.Day(), 0, 0, 0, 0, time.UTC)
		day2 := time.Date(n.Year(), n.Month(), n.Day(), 0, 0, 0, 0, time.UTC)
		if hours := day2.Sub(day1).Hours(); hours > 0 {
			elapsed = int(hours / 24)
		}
	}
	return domain.ReviewLog{
		Rating:        rating,
		ReviewedAt:    log.Review,
		ElapsedDays:   elapsed,
		ScheduledDays: int(next.ScheduledDays),
		Stability:     next.Stability,
		Difficulty:    next.Difficulty,
	}
}
