package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	fsrsadapter "chineselearn/backend/internal/adapters/fsrs"
	httpadapter "chineselearn/backend/internal/adapters/http"
	"chineselearn/backend/internal/adapters/postgres"
	"chineselearn/backend/internal/config"
	"chineselearn/backend/internal/services"
)

const requestRetention = 0.90 // D7: retención objetivo

func main() {
	cfg := config.Load()
	if cfg.DatabaseURL == "" {
		log.Fatal("falta DATABASE_URL; copia .env.example a .env y completa la cadena de conexión")
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("no se pudo crear el pool de PostgreSQL: %v", err)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		log.Fatalf("no se pudo conectar a PostgreSQL: %v", err)
	}

	store := postgres.NewStore(pool)
	clock := services.SystemClock{}
	scheduler := fsrsadapter.NewScheduler(requestRetention)

	handlers := httpadapter.Handlers{
		Due: services.ListDue{Cards: store, Clock: clock},
		Review: services.SubmitReview{
			Cards: store, Reviews: store, Scheduler: scheduler, Tx: store, Clock: clock,
		},
	}

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           httpadapter.NewRouter(handlers),
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		log.Printf("api escuchando en %s", cfg.Addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("servidor: %v", err)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("apagado: %v", err)
	}
}
