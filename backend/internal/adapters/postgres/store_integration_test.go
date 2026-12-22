//go:build integration

package postgres_test

import (
	"context"
	"database/sql"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"chineselearn/backend/internal/adapters/fsrs"
	"chineselearn/backend/internal/adapters/postgres"
	"chineselearn/backend/internal/domain"
	"chineselearn/backend/internal/services"
)

func ptr[T any](v T) *T { return &v }

// newStore deja la base de prueba vacía con el esquema aplicado. Usa
// TEST_DATABASE_URL (nunca la base de desarrollo) y se salta si no está.
func newStore(t *testing.T) (*postgres.Store, *pgxpool.Pool) {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL no está definida; se omite la prueba de integración")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatalf("conectar a la base de prueba: %v", err)
	}
	t.Cleanup(pool.Close)

	if _, err := pool.Exec(ctx, `drop schema public cascade; create schema public;`); err != nil {
		t.Fatalf("reiniciar esquema: %v", err)
	}
	if _, err := pool.Exec(ctx, schemaSQL(t)); err != nil {
		t.Fatalf("aplicar schema.sql: %v", err)
	}
	return postgres.NewStore(pool), pool
}

func schemaSQL(t *testing.T) string {
	t.Helper()
	dir, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	for {
		p := filepath.Join(dir, "db", "schema.sql")
		if b, err := os.ReadFile(p); err == nil {
			return string(b)
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			t.Fatal("no encontré db/schema.sql")
		}
		dir = parent
	}
}

func seedCard(t *testing.T, pool *pgxpool.Pool, hanzi, pinyin string, due time.Time, suspended bool) (cardID int64) {
	t.Helper()
	ctx := context.Background()
	var wordID int64
	if err := pool.QueryRow(ctx,
		`insert into word (hanzi, pinyin_toned, hsk_level, freq_rank) values ($1, $2, 1, 1) returning id`,
		hanzi, pinyin).Scan(&wordID); err != nil {
		t.Fatalf("insertar palabra: %v", err)
	}
	if err := pool.QueryRow(ctx,
		`insert into card (word_id, direction, state, due, suspended, reps) values ($1, 'recognition', 1, $2, $3, 0) returning id`,
		wordID, due, suspended).Scan(&cardID); err != nil {
		t.Fatalf("insertar tarjeta: %v", err)
	}
	return cardID
}

func TestListDueReturnsOnlyDueCardsWithWord(t *testing.T) {
	store, pool := newStore(t)
	now := time.Date(2026, 12, 14, 18, 0, 0, 0, time.UTC)

	dueID := seedCard(t, pool, "你好", "nǐ hǎo", now.Add(-time.Hour), false)
	seedCard(t, pool, "谢谢", "xiè xie", now.Add(24*time.Hour), false)
	seedCard(t, pool, "再见", "zài jiàn", now.Add(-time.Hour), true)

	got, err := store.ListDue(context.Background(), now)
	if err != nil {
		t.Fatalf("ListDue: %v", err)
	}
	if len(got) != 1 {
		t.Fatalf("vencidas = %d, quiero 1: %+v", len(got), got)
	}
	if got[0].CardID != dueID || got[0].Word.Hanzi != "你好" || got[0].Word.PinyinToned != "nǐ hǎo" ||
		got[0].Direction != domain.DirectionRecognition {
		t.Fatalf("tarjeta inesperada: %+v", got[0])
	}
	if !got[0].Due.Equal(now.Add(-time.Hour)) {
		t.Fatalf("due = %v, quiero %v", got[0].Due, now.Add(-time.Hour))
	}
	if got[0].Word.GlossEN != nil || got[0].Word.AudioURL != nil {
		t.Fatalf("los campos nulos deben seguir nulos: %+v", got[0].Word)
	}
}

func TestGetByIDReturnsNotFound(t *testing.T) {
	store, _ := newStore(t)
	_, err := store.GetByID(context.Background(), 999999)
	if !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("err = %v, quiero ErrNotFound", err)
	}
}

func TestSubmitReviewWithRealPostgresAndFSRS(t *testing.T) {
	store, pool := newStore(t)
	ctx := context.Background()
	now := time.Date(2026, 12, 14, 18, 0, 0, 0, time.UTC)
	cardID := seedCard(t, pool, "你好", "nǐ hǎo", now.Add(-time.Hour), false)

	svc := services.SubmitReview{
		Cards: store, Reviews: store, Scheduler: fsrs.NewScheduler(0.90), Tx: store,
		Clock: fixedClock{now},
	}
	in := services.SubmitReviewInput{
		CardID: cardID, ClientReviewID: "11111111-1111-4111-8111-111111111111",
		Rating: domain.RatingGood, ReviewedAt: now,
		DurationMS: ptr(1200), AudioPlayed: true,
	}

	got, err := svc.Execute(ctx, in)
	if err != nil {
		t.Fatalf("Execute: %v", err)
	}
	if got.Reps != 1 || got.State != domain.StateLearning || got.Step == nil || *got.Step != 1 {
		t.Fatalf("tarjeta actualizada inesperada: %+v", got)
	}

	var count int
	if err := pool.QueryRow(ctx, `select count(*) from review`).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 1 {
		t.Fatalf("filas en review = %d, quiero 1", count)
	}

	var (
		rating, prevState       int16
		elapsed, scheduled, dur sql.NullInt64
		audio                   bool
		prevStability, prevDiff sql.NullFloat64
	)
	if err := pool.QueryRow(ctx, `
		select rating, elapsed_days, scheduled_days, duration_ms, audio_played,
		       prev_state, prev_stability, prev_difficulty
		from review`).Scan(&rating, &elapsed, &scheduled, &dur, &audio, &prevState, &prevStability, &prevDiff); err != nil {
		t.Fatal(err)
	}
	if rating != 3 || !elapsed.Valid || elapsed.Int64 != 0 || !dur.Valid || dur.Int64 != 1200 || !audio ||
		prevState != 1 || prevStability.Valid || prevDiff.Valid {
		t.Fatalf("fila review inesperada: rating=%d elapsed=%v scheduled=%v dur=%v audio=%v prev=%d %v %v",
			rating, elapsed, scheduled, dur, audio, prevState, prevStability, prevDiff)
	}

	var (
		reps       int
		state      int16
		step       sql.NullInt64
		stability  sql.NullFloat64
		lastReview sql.NullTime
		due        time.Time
	)
	if err := pool.QueryRow(ctx, `select reps, state, step, stability, last_review, due from card where id = $1`, cardID).
		Scan(&reps, &state, &step, &stability, &lastReview, &due); err != nil {
		t.Fatal(err)
	}
	if reps != 1 || state != 1 || !step.Valid || step.Int64 != 1 || !stability.Valid || stability.Float64 <= 0 ||
		!lastReview.Valid || !due.After(now) {
		t.Fatalf("fila card inesperada: reps=%d state=%d step=%v stability=%v last=%v due=%v",
			reps, state, step, stability, lastReview, due)
	}

	// Reintento con el mismo client_review_id: no duplica ni mueve la tarjeta.
	if _, err := svc.Execute(ctx, in); err != nil {
		t.Fatalf("reintento: %v", err)
	}
	if err := pool.QueryRow(ctx, `select count(*) from review`).Scan(&count); err != nil {
		t.Fatal(err)
	}
	var repsAfter int
	var dueAfter time.Time
	if err := pool.QueryRow(ctx, `select reps, due from card where id = $1`, cardID).Scan(&repsAfter, &dueAfter); err != nil {
		t.Fatal(err)
	}
	if count != 1 || repsAfter != 1 || !dueAfter.Equal(due) {
		t.Fatalf("el reintento duplicó o movió: count=%d reps=%d due=%v (antes %v)", count, repsAfter, dueAfter, due)
	}
}

func TestInsertDuplicateClientIDMapsToDomainError(t *testing.T) {
	store, pool := newStore(t)
	now := time.Date(2026, 12, 14, 18, 0, 0, 0, time.UTC)
	cardID := seedCard(t, pool, "你好", "nǐ hǎo", now.Add(-time.Hour), false)
	review := domain.Review{
		CardID: cardID, ClientReviewID: "22222222-2222-4222-8222-222222222222",
		Rating: domain.RatingGood, ReviewedAt: now,
	}
	if err := store.Insert(context.Background(), review); err != nil {
		t.Fatalf("primer insert: %v", err)
	}
	err := store.Insert(context.Background(), review)
	if !errors.Is(err, domain.ErrDuplicateReview) {
		t.Fatalf("segundo insert = %v, quiero ErrDuplicateReview", err)
	}
}

type fixedClock struct{ t time.Time }

func (c fixedClock) Now() time.Time { return c.t }
