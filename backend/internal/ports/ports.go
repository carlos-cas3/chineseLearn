// Package ports define las interfaces que necesitan los casos de uso.
// Las implementan los adaptadores (postgres, fsrs) y se inyectan desde main.
package ports

import (
	"context"
	"time"

	"chineselearn/backend/internal/domain"
)

type CardRepository interface {
	GetByID(ctx context.Context, id int64) (domain.Card, error)
	// GetByIDForUpdate devuelve la tarjeta bloqueando su fila dentro de la transacción.
	GetByIDForUpdate(ctx context.Context, id int64) (domain.Card, error)
	ListDue(ctx context.Context, now time.Time) ([]domain.DueCard, error)
	Update(ctx context.Context, card domain.Card) error
}

type ReviewRepository interface {
	ExistsByClientID(ctx context.Context, clientReviewID string) (bool, error)
	Insert(ctx context.Context, review domain.Review) error
}

// Transactor ejecuta una función dentro de una única transacción.
type Transactor interface {
	WithinTx(ctx context.Context, fn func(ctx context.Context) error) error
}

// Scheduler aplica el algoritmo de repaso (FSRS) y devuelve el estado nuevo.
type Scheduler interface {
	Review(card domain.Card, now time.Time, rating domain.Rating) (domain.Card, domain.ReviewLog, error)
}

// Clock existe para fijar la hora en las pruebas.
type Clock interface {
	Now() time.Time
}
