package fsrs_test

import (
	"testing"
	"time"

	"chineselearn/backend/internal/adapters/fsrs"
	"chineselearn/backend/internal/domain"
)

func floatPtr(v float64) *float64 { return &v }

func TestNewCardGoodStartsLearningStep(t *testing.T) {
	now := time.Date(2026, 12, 14, 15, 0, 0, 0, time.UTC)
	card := domain.Card{
		ID: 1, WordID: 7, Direction: domain.DirectionRecognition,
		State: domain.StateLearning, Due: now,
	}

	got, log, err := fsrs.NewScheduler(0.90).Review(card, now, domain.RatingGood)
	if err != nil {
		t.Fatalf("Review: %v", err)
	}
	if got.State != domain.StateLearning {
		t.Fatalf("state = %v, quiero Learning", got.State)
	}
	if got.Step == nil || *got.Step != 1 {
		t.Fatalf("step = %v, quiero 1", got.Step)
	}
	if !got.Due.Equal(now.Add(10 * time.Minute)) {
		t.Fatalf("due = %v, quiero %v", got.Due, now.Add(10*time.Minute))
	}
	if got.ID != 1 || got.WordID != 7 || got.Direction != domain.DirectionRecognition {
		t.Fatalf("se perdieron los campos de la tarjeta: %+v", got)
	}
	if got.Reps != 1 || got.LastReview == nil || !got.LastReview.Equal(now) {
		t.Fatalf("reps = %d, last_review = %v", got.Reps, got.LastReview)
	}
	if got.Stability == nil || *got.Stability <= 0 || got.Difficulty == nil || *got.Difficulty <= 0 {
		t.Fatalf("stability/difficulty = %v / %v", got.Stability, got.Difficulty)
	}
	if log.ElapsedDays != 0 || log.ScheduledDays != 0 {
		t.Fatalf("días = %d / %d, quiero 0 / 0", log.ElapsedDays, log.ScheduledDays)
	}
	if log.Rating != domain.RatingGood || log.ReviewedAt.IsZero() {
		t.Fatalf("log inesperado: %+v", log)
	}
}

func TestNewCardEasyGraduatesToReview(t *testing.T) {
	now := time.Date(2026, 12, 14, 15, 0, 0, 0, time.UTC)
	card := domain.Card{
		ID: 2, WordID: 8, Direction: domain.DirectionRecognition,
		State: domain.StateLearning, Due: now,
	}

	got, log, err := fsrs.NewScheduler(0.90).Review(card, now, domain.RatingEasy)
	if err != nil {
		t.Fatalf("Review: %v", err)
	}
	if got.State != domain.StateReview {
		t.Fatalf("state = %v, quiero Review", got.State)
	}
	if log.ScheduledDays < 1 || !got.Due.After(now.Add(24*time.Hour)) {
		t.Fatalf("scheduled = %d, due = %v: debió graduarse con intervalo de días", log.ScheduledDays, got.Due)
	}
	if got.Step == nil || *got.Step != 0 {
		t.Fatalf("step = %v, quiero 0 al graduarse", got.Step)
	}
}

func TestReviewedCardAdvancesWithElapsedDays(t *testing.T) {
	now := time.Date(2026, 12, 14, 15, 0, 0, 0, time.UTC)
	lastReview := now.Add(-5 * 24 * time.Hour)
	card := domain.Card{
		ID: 3, WordID: 9, Direction: domain.DirectionRecognition,
		State:     domain.StateReview,
		Stability: floatPtr(10), Difficulty: floatPtr(5),
		Due: now.Add(-time.Hour), LastReview: &lastReview, Reps: 3,
	}

	got, log, err := fsrs.NewScheduler(0.90).Review(card, now, domain.RatingGood)
	if err != nil {
		t.Fatalf("Review: %v", err)
	}
	if log.ElapsedDays != 5 {
		t.Fatalf("elapsed_days = %d, quiero 5", log.ElapsedDays)
	}
	if got.Stability == nil || *got.Stability <= 10 {
		t.Fatalf("stability = %v, debió crecer sobre 10", got.Stability)
	}
	if got.Reps != 4 || got.State != domain.StateReview {
		t.Fatalf("reps = %d, state = %v", got.Reps, got.State)
	}
	if log.ScheduledDays < 1 || !got.Due.After(now) {
		t.Fatalf("scheduled = %d, due = %v", log.ScheduledDays, got.Due)
	}
}

func TestInvalidRatingReturnsError(t *testing.T) {
	now := time.Date(2026, 12, 14, 15, 0, 0, 0, time.UTC)
	card := domain.Card{ID: 4, State: domain.StateLearning, Due: now}
	if _, _, err := fsrs.NewScheduler(0.90).Review(card, now, domain.Rating(9)); err == nil {
		t.Fatal("quería error para calificación fuera de rango")
	}
}
