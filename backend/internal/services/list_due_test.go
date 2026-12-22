package services_test

import (
	"context"
	"testing"
	"time"

	"chineselearn/backend/internal/domain"
	"chineselearn/backend/internal/services"
	"chineselearn/backend/internal/testutil/memstore"
)

func TestListDueReturnsOnlyDueCardsWithWord(t *testing.T) {
	now := time.Date(2026, 12, 14, 15, 0, 0, 0, time.UTC)
	store := memstore.New()
	store.Words[1] = domain.Word{ID: 1, Hanzi: "你好", PinyinToned: "nǐ hǎo", HSKLevel: 1}
	store.Cards[1] = domain.Card{ID: 1, WordID: 1, Direction: domain.DirectionRecognition, Due: now.Add(-time.Hour)}
	store.Cards[2] = domain.Card{ID: 2, WordID: 1, Direction: domain.DirectionRecognition, Due: now.Add(time.Hour)}
	store.Cards[3] = domain.Card{ID: 3, WordID: 1, Direction: domain.DirectionRecognition, Due: now.Add(-time.Hour), Suspended: true}

	svc := services.ListDue{Cards: store, Clock: memstore.Clock{T: now}}
	got, err := svc.Execute(context.Background())
	if err != nil {
		t.Fatalf("Execute: %v", err)
	}
	if len(got) != 1 {
		t.Fatalf("tarjetas vencidas = %d, quiero 1: %+v", len(got), got)
	}
	if got[0].CardID != 1 || got[0].Word.Hanzi != "你好" || got[0].Direction != domain.DirectionRecognition {
		t.Fatalf("tarjeta inesperada: %+v", got[0])
	}
}

func TestListDueReturnsEmptySliceWhenNothingIsDue(t *testing.T) {
	now := time.Date(2026, 12, 14, 15, 0, 0, 0, time.UTC)
	store := memstore.New()
	store.Words[1] = domain.Word{ID: 1, Hanzi: "你好", PinyinToned: "nǐ hǎo", HSKLevel: 1}
	store.Cards[2] = domain.Card{ID: 2, WordID: 1, Direction: domain.DirectionRecognition, Due: now.Add(time.Hour)}

	svc := services.ListDue{Cards: store, Clock: memstore.Clock{T: now}}
	got, err := svc.Execute(context.Background())
	if err != nil {
		t.Fatalf("Execute: %v", err)
	}
	if got == nil || len(got) != 0 {
		t.Fatalf("quiero slice vacío no nulo, llegó %#v", got)
	}
}
