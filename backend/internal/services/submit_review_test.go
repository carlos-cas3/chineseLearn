package services_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"chineselearn/backend/internal/domain"
	"chineselearn/backend/internal/services"
	"chineselearn/backend/internal/testutil/memstore"
)

func ptr[T any](v T) *T { return &v }

type submitFixture struct {
	store *memstore.Store
	sched *memstore.Scheduler
	now   time.Time
	svc   services.SubmitReview
}

func newSubmitFixture(t *testing.T) submitFixture {
	t.Helper()
	now := time.Date(2026, 12, 14, 15, 0, 0, 0, time.UTC)

	store := memstore.New()
	store.Words[1] = domain.Word{ID: 1, Hanzi: "你好", PinyinToned: "nǐ hǎo", HSKLevel: 1}
	store.Cards[10] = domain.Card{
		ID: 10, WordID: 1, Direction: domain.DirectionRecognition,
		State: domain.StateLearning, Due: now.Add(-24 * time.Hour),
	}

	sched := &memstore.Scheduler{
		Next: domain.Card{
			ID: 10, WordID: 1, Direction: domain.DirectionRecognition,
			State: domain.StateReview, Step: ptr(0),
			Stability: ptr(12.5), Difficulty: ptr(5.2),
			Due: now.Add(24 * time.Hour), LastReview: ptr(now), Reps: 1,
		},
		Log: domain.ReviewLog{
			Rating: domain.RatingGood, ReviewedAt: now,
			ElapsedDays: 0, ScheduledDays: 1, Stability: 12.5, Difficulty: 5.2,
		},
	}

	svc := services.SubmitReview{
		Cards: store, Reviews: store, Scheduler: sched, Tx: store,
		Clock: memstore.Clock{T: now},
	}
	return submitFixture{store: store, sched: sched, now: now, svc: svc}
}

func TestSubmitReviewRecordsReviewAndUpdatesCard(t *testing.T) {
	f := newSubmitFixture(t)
	want := f.sched.Next

	got, err := f.svc.Execute(context.Background(), services.SubmitReviewInput{
		CardID: 10, ClientReviewID: "11111111-1111-4111-8111-111111111111",
		Rating: domain.RatingGood, ReviewedAt: f.now,
		DurationMS: ptr(1500), AudioPlayed: true,
	})
	if err != nil {
		t.Fatalf("Execute: %v", err)
	}

	if got.State != want.State || got.Reps != want.Reps || !got.Due.Equal(want.Due) {
		t.Fatalf("tarjeta devuelta = %+v, quiero %+v", got, want)
	}
	if stored := f.store.Cards[10]; stored.State != want.State || stored.Reps != 1 || stored.Stability == nil || *stored.Stability != 12.5 {
		t.Fatalf("tarjeta guardada = %+v", stored)
	}

	if len(f.store.Reviews) != 1 {
		t.Fatalf("repasos guardados = %d, quiero 1", len(f.store.Reviews))
	}
	r := f.store.Reviews[0]
	if r.CardID != 10 || r.Rating != domain.RatingGood || r.ClientReviewID != "11111111-1111-4111-8111-111111111111" {
		t.Fatalf("fila de review inesperada: %+v", r)
	}
	if !r.ReviewedAt.Equal(f.now) || !r.ReviewedAt.Equal(r.ReviewedAt.UTC()) {
		t.Fatalf("reviewed_at = %v, quiero %v en UTC", r.ReviewedAt, f.now)
	}
	if r.ElapsedDays == nil || *r.ElapsedDays != 0 || r.ScheduledDays == nil || *r.ScheduledDays != 1 {
		t.Fatalf("días = %v / %v, quiero 0 / 1", r.ElapsedDays, r.ScheduledDays)
	}
	if r.DurationMS == nil || *r.DurationMS != 1500 || !r.AudioPlayed {
		t.Fatalf("latencia/audio = %v / %v, quiero 1500 / true", r.DurationMS, r.AudioPlayed)
	}
	if r.PrevState == nil || *r.PrevState != domain.StateLearning || r.PrevStability != nil || r.PrevDifficulty != nil {
		t.Fatalf("estado previo = %v, %v, %v", r.PrevState, r.PrevStability, r.PrevDifficulty)
	}
	if f.sched.Calls != 1 || f.sched.LastRating != domain.RatingGood || !f.sched.LastNow.Equal(f.now) {
		t.Fatalf("scheduler llamado %d veces con %v en %v", f.sched.Calls, f.sched.LastRating, f.sched.LastNow)
	}
}

func TestSubmitReviewIsIdempotentByClientReviewID(t *testing.T) {
	f := newSubmitFixture(t)
	in := services.SubmitReviewInput{
		CardID: 10, ClientReviewID: "22222222-2222-4222-8222-222222222222",
		Rating: domain.RatingGood, ReviewedAt: f.now,
	}

	if _, err := f.svc.Execute(context.Background(), in); err != nil {
		t.Fatalf("primer envío: %v", err)
	}
	cardAfterFirst := f.store.Cards[10]

	got, err := f.svc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("reintento: %v", err)
	}
	if len(f.store.Reviews) != 1 {
		t.Fatalf("repasos guardados = %d, quiero 1", len(f.store.Reviews))
	}
	if f.sched.Calls != 1 {
		t.Fatalf("scheduler llamado %d veces, quiero 1", f.sched.Calls)
	}
	if got.Reps != cardAfterFirst.Reps || !got.Due.Equal(cardAfterFirst.Due) {
		t.Fatalf("el reintento movió la tarjeta: %+v vs %+v", got, cardAfterFirst)
	}
}

func TestSubmitReviewRejectsInvalidRating(t *testing.T) {
	f := newSubmitFixture(t)
	_, err := f.svc.Execute(context.Background(), services.SubmitReviewInput{
		CardID: 10, ClientReviewID: "33333333-3333-4333-8333-333333333333",
		Rating: domain.Rating(5), ReviewedAt: f.now,
	})
	if !errors.Is(err, domain.ErrInvalidRating) {
		t.Fatalf("err = %v, quiero ErrInvalidRating", err)
	}
	if f.sched.Calls != 0 || len(f.store.Reviews) != 0 {
		t.Fatalf("no debió tocar nada: scheduler=%d reviews=%d", f.sched.Calls, len(f.store.Reviews))
	}
}

func TestSubmitReviewRequiresClientReviewID(t *testing.T) {
	f := newSubmitFixture(t)
	_, err := f.svc.Execute(context.Background(), services.SubmitReviewInput{
		CardID: 10, Rating: domain.RatingGood, ReviewedAt: f.now,
	})
	if !errors.Is(err, domain.ErrMissingClientReviewID) {
		t.Fatalf("err = %v, quiero ErrMissingClientReviewID", err)
	}
}

func TestSubmitReviewReturnsNotFoundForUnknownCard(t *testing.T) {
	f := newSubmitFixture(t)
	_, err := f.svc.Execute(context.Background(), services.SubmitReviewInput{
		CardID: 99, ClientReviewID: "44444444-4444-4444-8444-444444444444",
		Rating: domain.RatingGood, ReviewedAt: f.now,
	})
	if !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("err = %v, quiero ErrNotFound", err)
	}
	if f.sched.Calls != 0 {
		t.Fatalf("scheduler llamado %d veces, quiero 0", f.sched.Calls)
	}
}

func TestSubmitReviewRollsBackWhenInsertFails(t *testing.T) {
	f := newSubmitFixture(t)
	f.store.InsertErr = errors.New("fallo simulado")
	before := f.store.Cards[10]

	_, err := f.svc.Execute(context.Background(), services.SubmitReviewInput{
		CardID: 10, ClientReviewID: "55555555-5555-4555-8555-555555555555",
		Rating: domain.RatingGood, ReviewedAt: f.now,
	})
	if err == nil {
		t.Fatal("quería error del insert")
	}
	if len(f.store.Reviews) != 0 {
		t.Fatalf("review quedó guardada: %+v", f.store.Reviews)
	}
	if after := f.store.Cards[10]; after.Reps != before.Reps || !after.Due.Equal(before.Due) {
		t.Fatalf("la tarjeta cambió: %+v vs %+v", after, before)
	}
}

func TestSubmitReviewUsesClockWhenReviewedAtIsZero(t *testing.T) {
	f := newSubmitFixture(t)
	clock := memstore.Clock{T: f.now.Add(2 * time.Hour)}
	f.svc.Clock = clock

	if _, err := f.svc.Execute(context.Background(), services.SubmitReviewInput{
		CardID: 10, ClientReviewID: "66666666-6666-4666-8666-666666666666",
		Rating: domain.RatingGood,
	}); err != nil {
		t.Fatalf("Execute: %v", err)
	}
	if got := f.store.Reviews[0].ReviewedAt; !got.Equal(clock.T) {
		t.Fatalf("reviewed_at = %v, quiero %v", got, clock.T)
	}
	if !f.sched.LastNow.Equal(clock.T) {
		t.Fatalf("scheduler recibió %v, quiero %v", f.sched.LastNow, clock.T)
	}
}
