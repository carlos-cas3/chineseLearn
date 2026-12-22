package httpadapter_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	httpadapter "chineselearn/backend/internal/adapters/http"
	"chineselearn/backend/internal/domain"
	"chineselearn/backend/internal/services"
	"chineselearn/backend/internal/testutil/memstore"
)

var testNow = time.Date(2026, 12, 14, 18, 0, 0, 0, time.UTC)

func floatPtr(v float64) *float64 { return &v }

func newAPI(t *testing.T) (http.Handler, *memstore.Store, *memstore.Scheduler) {
	t.Helper()
	store := memstore.New()
	store.Words[1] = domain.Word{ID: 1, Hanzi: "你好", PinyinToned: "nǐ hǎo", HSKLevel: 1}
	store.Cards[10] = domain.Card{
		ID: 10, WordID: 1, Direction: domain.DirectionRecognition,
		State: domain.StateLearning, Due: testNow.Add(-time.Hour),
	}
	sched := &memstore.Scheduler{
		Next: domain.Card{
			ID: 10, WordID: 1, Direction: domain.DirectionRecognition,
			State: domain.StateReview, Stability: floatPtr(12.5), Difficulty: floatPtr(5.2),
			Due: testNow.Add(24 * time.Hour), LastReview: &testNow, Reps: 1,
		},
		Log: domain.ReviewLog{Rating: domain.RatingGood, ReviewedAt: testNow, ScheduledDays: 1, Stability: 12.5, Difficulty: 5.2},
	}
	h := httpadapter.NewRouter(httpadapter.Handlers{
		Due: services.ListDue{Cards: store, Clock: memstore.Clock{T: testNow}},
		Review: services.SubmitReview{
			Cards: store, Reviews: store, Scheduler: sched, Tx: store,
			Clock: memstore.Clock{T: testNow},
		},
	})
	return h, store, sched
}

func doRequest(h http.Handler, method, path, body string) *httptest.ResponseRecorder {
	var req *http.Request
	if body == "" {
		req = httptest.NewRequest(method, path, nil)
	} else {
		req = httptest.NewRequest(method, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestHealthReturnsOK(t *testing.T) {
	rec := doRequest(httpadapter.NewRouter(httpadapter.Handlers{}), http.MethodGet, "/healthz", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("body no es JSON: %v", err)
	}
	if body["status"] != "ok" {
		t.Fatalf("status = %q, want ok", body["status"])
	}
}

func TestDueReturnsContractJSON(t *testing.T) {
	h, _, _ := newAPI(t)
	rec := doRequest(h, http.MethodGet, "/api/due", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}

	want := `[{"cardId":10,"word":{"id":1,"hanzi":"你好","pinyinToned":"nǐ hǎo","pinyinNumeric":null,"pos":null,"glossEs":null,"glossEn":null,"audioUrl":null,"hskLevel":1,"freqRank":null,"notes":null},"direction":"recognition","due":"2026-12-14T17:00:00Z"}]`
	if got := strings.TrimSpace(rec.Body.String()); got != want {
		t.Fatalf("contrato JSON distinto:\n got: %s\nwant: %s", got, want)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		t.Fatalf("Content-Type = %q", ct)
	}
}

func TestDueReturnsEmptyArrayWhenNothingIsDue(t *testing.T) {
	store := memstore.New()
	store.Cards[1] = domain.Card{ID: 1, WordID: 1, Due: testNow.Add(time.Hour)}
	h := httpadapter.NewRouter(httpadapter.Handlers{
		Due: services.ListDue{Cards: store, Clock: memstore.Clock{T: testNow}},
	})
	rec := doRequest(h, http.MethodGet, "/api/due", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if got := strings.TrimSpace(rec.Body.String()); got != "[]" {
		t.Fatalf("body = %s, quiero []", got)
	}
}

const validReviewBody = `{"clientReviewId":"11111111-1111-4111-8111-111111111111","cardId":10,"rating":3,"reviewedAt":"2026-12-14T18:00:00Z","durationMs":1200,"audioPlayed":true}`

func TestSubmitReviewReturns204AndRecordsReview(t *testing.T) {
	h, store, _ := newAPI(t)
	rec := doRequest(h, http.MethodPost, "/api/reviews", validReviewBody)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	if rec.Body.Len() != 0 {
		t.Fatalf("204 no debe llevar cuerpo: %q", rec.Body.String())
	}
	if len(store.Reviews) != 1 {
		t.Fatalf("repasos = %d, quiero 1", len(store.Reviews))
	}
	r := store.Reviews[0]
	if r.CardID != 10 || r.Rating != domain.RatingGood || !r.AudioPlayed || r.DurationMS == nil || *r.DurationMS != 1200 {
		t.Fatalf("review inesperada: %+v", r)
	}
	if store.Cards[10].State != domain.StateReview {
		t.Fatalf("la tarjeta no se actualizó: %+v", store.Cards[10])
	}
}

func TestSubmitReviewIsIdempotent(t *testing.T) {
	h, store, sched := newAPI(t)
	for i := 0; i < 2; i++ {
		rec := doRequest(h, http.MethodPost, "/api/reviews", validReviewBody)
		if rec.Code != http.StatusNoContent {
			t.Fatalf("envío %d: status = %d: %s", i+1, rec.Code, rec.Body.String())
		}
	}
	if len(store.Reviews) != 1 || sched.Calls != 1 {
		t.Fatalf("reviews = %d, scheduler = %d; quiero 1 y 1", len(store.Reviews), sched.Calls)
	}
}

func TestSubmitReviewRejectsInvalidRating(t *testing.T) {
	h, store, _ := newAPI(t)
	body := `{"clientReviewId":"11111111-1111-4111-8111-111111111111","cardId":10,"rating":5,"reviewedAt":"2026-12-14T18:00:00Z"}`
	rec := doRequest(h, http.MethodPost, "/api/reviews", body)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, quiero 400: %s", rec.Code, rec.Body.String())
	}
	assertErrorJSON(t, rec.Body.Bytes())
	if len(store.Reviews) != 0 {
		t.Fatalf("no debió guardar nada: %+v", store.Reviews)
	}
}

func TestSubmitReviewReturns404ForUnknownCard(t *testing.T) {
	h, _, _ := newAPI(t)
	body := `{"clientReviewId":"11111111-1111-4111-8111-111111111111","cardId":99,"rating":3,"reviewedAt":"2026-12-14T18:00:00Z"}`
	rec := doRequest(h, http.MethodPost, "/api/reviews", body)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, quiero 404: %s", rec.Code, rec.Body.String())
	}
	assertErrorJSON(t, rec.Body.Bytes())
}

func TestSubmitReviewRejectsMalformedJSON(t *testing.T) {
	h, _, _ := newAPI(t)
	rec := doRequest(h, http.MethodPost, "/api/reviews", `{"cardId":`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, quiero 400: %s", rec.Code, rec.Body.String())
	}
	assertErrorJSON(t, rec.Body.Bytes())
}

func TestSubmitReviewRejectsInvalidClientReviewID(t *testing.T) {
	h, store, _ := newAPI(t)
	body := `{"clientReviewId":"no-es-uuid","cardId":10,"rating":3,"reviewedAt":"2026-12-14T18:00:00Z"}`
	rec := doRequest(h, http.MethodPost, "/api/reviews", body)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, quiero 400: %s", rec.Code, rec.Body.String())
	}
	if len(store.Reviews) != 0 {
		t.Fatalf("no debió guardar nada: %+v", store.Reviews)
	}
}

func TestSubmitReviewRejectsMissingCardID(t *testing.T) {
	h, _, _ := newAPI(t)
	body := `{"clientReviewId":"11111111-1111-4111-8111-111111111111","cardId":0,"rating":3,"reviewedAt":"2026-12-14T18:00:00Z"}`
	rec := doRequest(h, http.MethodPost, "/api/reviews", body)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, quiero 400: %s", rec.Code, rec.Body.String())
	}
}

func assertErrorJSON(t *testing.T, raw []byte) {
	t.Helper()
	var body map[string]string
	if err := json.Unmarshal(raw, &body); err != nil {
		t.Fatalf("el error no es JSON: %v (%s)", err, raw)
	}
	if body["error"] == "" {
		t.Fatalf("falta el campo error: %s", raw)
	}
}
