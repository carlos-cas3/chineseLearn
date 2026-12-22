package domain

import "time"

// Review es una fila del historial de repasos (tabla review). Es de solo agregado:
// no se edita ni se borra.
type Review struct {
	ID             int64
	CardID         int64
	ClientReviewID string
	Rating         Rating
	ReviewedAt     time.Time
	ElapsedDays    *int
	ScheduledDays  *int
	DurationMS     *int
	AudioPlayed    bool
	PrevState      *State
	PrevStability  *float64
	PrevDifficulty *float64
}

// ReviewLog es lo que devuelve el planificador al calificar una tarjeta.
type ReviewLog struct {
	Rating        Rating
	ReviewedAt    time.Time
	ElapsedDays   int
	ScheduledDays int
	Stability     float64
	Difficulty    float64
}
