// Package httpadapter es el adaptador de entrada: traduce HTTP hacia el dominio.
package httpadapter

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"regexp"
	"time"

	"chineselearn/backend/internal/domain"
	"chineselearn/backend/internal/services"
)

var uuidPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

type DueLister interface {
	Execute(ctx context.Context) ([]domain.DueCard, error)
}

type ReviewSubmitter interface {
	Execute(ctx context.Context, in services.SubmitReviewInput) (domain.Card, error)
}

type Handlers struct {
	Due    DueLister
	Review ReviewSubmitter
}

// NewRouter arma las rutas de la API.
func NewRouter(h Handlers) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", handleHealth)
	if h.Due != nil {
		mux.HandleFunc("GET /api/due", handleDue(h.Due))
	}
	if h.Review != nil {
		mux.HandleFunc("POST /api/reviews", handleSubmitReview(h.Review))
	}
	return mux
}

func handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

type wordDTO struct {
	ID            int64   `json:"id"`
	Hanzi         string  `json:"hanzi"`
	PinyinToned   string  `json:"pinyinToned"`
	PinyinNumeric *string `json:"pinyinNumeric"`
	POS           *string `json:"pos"`
	GlossES       *string `json:"glossEs"`
	GlossEN       *string `json:"glossEn"`
	AudioURL      *string `json:"audioUrl"`
	HSKLevel      int     `json:"hskLevel"`
	FreqRank      *int    `json:"freqRank"`
	Notes         *string `json:"notes"`
}

type dueCardDTO struct {
	CardID    int64     `json:"cardId"`
	Word      wordDTO   `json:"word"`
	Direction string    `json:"direction"`
	Due       time.Time `json:"due"`
}

func toDueCardDTO(c domain.DueCard) dueCardDTO {
	w := c.Word
	return dueCardDTO{
		CardID: c.CardID,
		Word: wordDTO{
			ID: w.ID, Hanzi: w.Hanzi, PinyinToned: w.PinyinToned,
			PinyinNumeric: w.PinyinNumeric, POS: w.POS,
			GlossES: w.GlossES, GlossEN: w.GlossEN, AudioURL: w.AudioURL,
			HSKLevel: w.HSKLevel, FreqRank: w.FreqRank, Notes: w.Notes,
		},
		Direction: string(c.Direction),
		Due:       c.Due.UTC(),
	}
}

func handleDue(lister DueLister) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		due, err := lister.Execute(r.Context())
		if err != nil {
			log.Printf("listar vencidas: %v", err)
			writeError(w, http.StatusInternalServerError, "error interno")
			return
		}
		out := make([]dueCardDTO, 0, len(due))
		for _, c := range due {
			out = append(out, toDueCardDTO(c))
		}
		writeJSON(w, http.StatusOK, out)
	}
}

type reviewRequest struct {
	ClientReviewID string    `json:"clientReviewId"`
	CardID         int64     `json:"cardId"`
	Rating         int       `json:"rating"`
	ReviewedAt     time.Time `json:"reviewedAt"`
	DurationMS     *int      `json:"durationMs"`
	AudioPlayed    bool      `json:"audioPlayed"`
}

func handleSubmitReview(submitter ReviewSubmitter) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req reviewRequest
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "JSON inválido")
			return
		}
		if !uuidPattern.MatchString(req.ClientReviewID) {
			writeError(w, http.StatusBadRequest, "clientReviewId debe ser un UUID")
			return
		}
		if req.CardID <= 0 {
			writeError(w, http.StatusBadRequest, "cardId inválido")
			return
		}

		_, err := submitter.Execute(r.Context(), services.SubmitReviewInput{
			CardID:         req.CardID,
			ClientReviewID: req.ClientReviewID,
			Rating:         domain.Rating(req.Rating),
			ReviewedAt:     req.ReviewedAt,
			DurationMS:     req.DurationMS,
			AudioPlayed:    req.AudioPlayed,
		})
		switch {
		case err == nil:
			w.WriteHeader(http.StatusNoContent)
		case errors.Is(err, domain.ErrInvalidRating), errors.Is(err, domain.ErrMissingClientReviewID):
			writeError(w, http.StatusBadRequest, err.Error())
		case errors.Is(err, domain.ErrNotFound):
			writeError(w, http.StatusNotFound, "tarjeta no encontrada")
		default:
			log.Printf("registrar repaso: %v", err)
			writeError(w, http.StatusInternalServerError, "error interno")
		}
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
