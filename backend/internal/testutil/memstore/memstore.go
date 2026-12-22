// Package memstore ofrece dobles en memoria de los puertos para las pruebas.
package memstore

import (
	"context"
	"maps"
	"sort"
	"time"

	"chineselearn/backend/internal/domain"
)

// Store implementa CardRepository, ReviewRepository y Transactor en memoria.
type Store struct {
	Words   map[int64]domain.Word
	Cards   map[int64]domain.Card
	Reviews []domain.Review

	// InsertErr permite simular un fallo al insertar el repaso.
	InsertErr error

	clientIDs map[string]bool
}

func New() *Store {
	return &Store{
		Words:     make(map[int64]domain.Word),
		Cards:     make(map[int64]domain.Card),
		clientIDs: make(map[string]bool),
	}
}

func (s *Store) GetByID(_ context.Context, id int64) (domain.Card, error) {
	c, ok := s.Cards[id]
	if !ok {
		return domain.Card{}, domain.ErrNotFound
	}
	return c, nil
}

func (s *Store) GetByIDForUpdate(ctx context.Context, id int64) (domain.Card, error) {
	return s.GetByID(ctx, id)
}

func (s *Store) ListDue(_ context.Context, now time.Time) ([]domain.DueCard, error) {
	due := []domain.DueCard{}
	for _, c := range s.Cards {
		if c.Suspended || c.Due.After(now) {
			continue
		}
		due = append(due, domain.DueCard{
			CardID:    c.ID,
			Word:      s.Words[c.WordID],
			Direction: c.Direction,
			Due:       c.Due,
		})
	}
	sort.Slice(due, func(i, j int) bool {
		if due[i].Due.Equal(due[j].Due) {
			return due[i].CardID < due[j].CardID
		}
		return due[i].Due.Before(due[j].Due)
	})
	return due, nil
}

func (s *Store) Update(_ context.Context, card domain.Card) error {
	if _, ok := s.Cards[card.ID]; !ok {
		return domain.ErrNotFound
	}
	s.Cards[card.ID] = card
	return nil
}

func (s *Store) ExistsByClientID(_ context.Context, clientReviewID string) (bool, error) {
	return s.clientIDs[clientReviewID], nil
}

func (s *Store) Insert(_ context.Context, review domain.Review) error {
	if s.InsertErr != nil {
		return s.InsertErr
	}
	if s.clientIDs[review.ClientReviewID] {
		return domain.ErrDuplicateReview
	}
	s.clientIDs[review.ClientReviewID] = true
	review.ID = int64(len(s.Reviews) + 1)
	s.Reviews = append(s.Reviews, review)
	return nil
}

// WithinTx imita la transacción: si fn falla, restaura el estado anterior.
func (s *Store) WithinTx(ctx context.Context, fn func(ctx context.Context) error) error {
	cards := cloneMap(s.Cards)
	reviews := append([]domain.Review(nil), s.Reviews...)
	ids := cloneMap(s.clientIDs)

	if err := fn(ctx); err != nil {
		s.Cards = cards
		s.Reviews = reviews
		s.clientIDs = ids
		return err
	}
	return nil
}

func cloneMap[K comparable, V any](m map[K]V) map[K]V {
	cp := make(map[K]V, len(m))
	maps.Copy(cp, m)
	return cp
}

// Scheduler es un doble de ports.Scheduler que devuelve un resultado fijo.
type Scheduler struct {
	Next domain.Card
	Log  domain.ReviewLog
	Err  error

	Calls      int
	LastCard   domain.Card
	LastNow    time.Time
	LastRating domain.Rating
}

func (f *Scheduler) Review(card domain.Card, now time.Time, rating domain.Rating) (domain.Card, domain.ReviewLog, error) {
	f.Calls++
	f.LastCard, f.LastNow, f.LastRating = card, now, rating
	if f.Err != nil {
		return domain.Card{}, domain.ReviewLog{}, f.Err
	}
	return f.Next, f.Log, nil
}

// Clock devuelve siempre la misma hora.
type Clock struct {
	T time.Time
}

func (c Clock) Now() time.Time { return c.T }
