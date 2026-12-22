package domain

import "time"

// Direction es el sentido de una tarjeta (columna card.direction).
type Direction string

const (
	DirectionRecognition Direction = "recognition"
	DirectionProduction  Direction = "production"
)

// State es el estado FSRS de una tarjeta (columna card.state).
type State int

const (
	StateLearning   State = 1
	StateReview     State = 2
	StateRelearning State = 3
)

// Rating es la calificación que da el usuario en el reverso (1 a 4).
type Rating int

const (
	RatingAgain Rating = 1
	RatingHard  Rating = 2
	RatingGood  Rating = 3
	RatingEasy  Rating = 4
)

// Card es el estado vigente de una tarjeta (tabla card).
type Card struct {
	ID         int64
	WordID     int64
	Direction  Direction
	State      State
	Step       *int
	Stability  *float64
	Difficulty *float64
	Due        time.Time
	LastReview *time.Time
	Reps       int
	Lapses     int
	Suspended  bool
}

// Recognized aplica la definición operativa de D8 para la fase 1:
// una tarjeta está reconocida cuando su estabilidad FSRS llega a 30 días.
func (c Card) Recognized() bool {
	return c.Stability != nil && *c.Stability >= 30
}

// DueCard es una tarjeta vencida junto con su palabra, para la cola de repaso.
type DueCard struct {
	CardID    int64
	Word      Word
	Direction Direction
	Due       time.Time
}
