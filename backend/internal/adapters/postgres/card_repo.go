package postgres

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"

	"chineselearn/backend/internal/domain"
)

const cardColumns = `id, word_id, direction, state, step, stability, difficulty, due, last_review, reps, lapses, suspended`

func scanCard(row pgx.Row) (domain.Card, error) {
	var (
		c          domain.Card
		direction  string
		state      int16
		step       sql.NullInt64
		stability  sql.NullFloat64
		difficulty sql.NullFloat64
		lastReview sql.NullTime
	)
	err := row.Scan(&c.ID, &c.WordID, &direction, &state, &step, &stability, &difficulty,
		&c.Due, &lastReview, &c.Reps, &c.Lapses, &c.Suspended)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.Card{}, domain.ErrNotFound
		}
		return domain.Card{}, err
	}
	c.Direction = domain.Direction(direction)
	c.State = domain.State(state)
	c.Step = toPtrInt(step)
	c.Stability = toPtrFloat(stability)
	c.Difficulty = toPtrFloat(difficulty)
	c.LastReview = toPtrTime(lastReview)
	c.Due = c.Due.UTC()
	return c, nil
}

func (s *Store) GetByID(ctx context.Context, id int64) (domain.Card, error) {
	return scanCard(s.conn(ctx).QueryRow(ctx, `select `+cardColumns+` from card where id = $1`, id))
}

func (s *Store) GetByIDForUpdate(ctx context.Context, id int64) (domain.Card, error) {
	return scanCard(s.conn(ctx).QueryRow(ctx, `select `+cardColumns+` from card where id = $1 for update`, id))
}

func (s *Store) ListDue(ctx context.Context, now time.Time) ([]domain.DueCard, error) {
	rows, err := s.conn(ctx).Query(ctx, `
		select c.id, c.direction, c.due,
		       w.id, w.hanzi, w.pinyin_toned, w.pinyin_numeric, w.pos,
		       w.gloss_es, w.gloss_en, w.audio_url, w.hsk_level, w.freq_rank, w.notes
		from card c
		join word w on w.id = c.word_id
		where not c.suspended and c.due <= $1
		order by c.due, c.id`, now)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	due := []domain.DueCard{}
	for rows.Next() {
		var (
			d         domain.DueCard
			direction string
			w         domain.Word
			pinyinNum sql.NullString
			pos       sql.NullString
			glossES   sql.NullString
			glossEN   sql.NullString
			audioURL  sql.NullString
			freqRank  sql.NullInt64
			notes     sql.NullString
		)
		if err := rows.Scan(&d.CardID, &direction, &d.Due,
			&w.ID, &w.Hanzi, &w.PinyinToned, &pinyinNum, &pos,
			&glossES, &glossEN, &audioURL, &w.HSKLevel, &freqRank, &notes); err != nil {
			return nil, err
		}
		d.Direction = domain.Direction(direction)
		d.Due = d.Due.UTC()
		w.PinyinNumeric = toPtrString(pinyinNum)
		w.POS = toPtrString(pos)
		w.GlossES = toPtrString(glossES)
		w.GlossEN = toPtrString(glossEN)
		w.AudioURL = toPtrString(audioURL)
		w.FreqRank = toPtrInt(freqRank)
		w.Notes = toPtrString(notes)
		d.Word = w
		due = append(due, d)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return due, nil
}

func (s *Store) Update(ctx context.Context, card domain.Card) error {
	tag, err := s.conn(ctx).Exec(ctx, `
		update card
		set state = $2, step = $3, stability = $4, difficulty = $5,
		    due = $6, last_review = $7, reps = $8, lapses = $9, suspended = $10
		where id = $1`,
		card.ID, int16(card.State), nullInt(card.Step), nullFloat(card.Stability), nullFloat(card.Difficulty),
		card.Due.UTC(), nullTime(card.LastReview), card.Reps, card.Lapses, card.Suspended)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return domain.ErrNotFound
	}
	return nil
}
