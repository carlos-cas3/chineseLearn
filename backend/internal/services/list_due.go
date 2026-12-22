package services

import (
	"context"

	"chineselearn/backend/internal/domain"
	"chineselearn/backend/internal/ports"
)

// ListDue devuelve la cola de repaso: tarjetas vencidas con su palabra.
type ListDue struct {
	Cards ports.CardRepository
	Clock ports.Clock
}

func (s ListDue) Execute(ctx context.Context) ([]domain.DueCard, error) {
	due, err := s.Cards.ListDue(ctx, s.Clock.Now())
	if err != nil {
		return nil, err
	}
	if due == nil {
		due = []domain.DueCard{}
	}
	return due, nil
}
