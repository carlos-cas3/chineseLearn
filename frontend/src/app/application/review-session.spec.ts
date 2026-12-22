import { TestBed } from '@angular/core/testing';
import { ReviewSession } from './review-session';
import { REVIEW_API, ReviewApi } from '../core/ports/review-api';
import { DueCard, ReviewRequest, Word } from '../core/domain/models';

function makeWord(hanzi: string, extra: Partial<Word> = {}): Word {
  return {
    id: 1,
    hanzi,
    pinyinToned: 'ài',
    pinyinNumeric: null,
    pos: null,
    glossEs: null,
    glossEn: 'to love',
    audioUrl: null,
    hskLevel: 1,
    freqRank: 1,
    notes: null,
    ...extra,
  };
}

function makeCard(cardId: number, hanzi: string, extra: Partial<Word> = {}): DueCard {
  return {
    cardId,
    direction: 'recognition',
    due: '2026-12-14T17:00:00Z',
    word: makeWord(hanzi, extra),
  };
}

class FakeReviewApi implements ReviewApi {
  queue: DueCard[] = [];
  failLoad = false;
  failNextSubmit = false;
  attempts: ReviewRequest[] = [];
  submitted: ReviewRequest[] = [];

  async getDueQueue(): Promise<DueCard[]> {
    if (this.failLoad) {
      throw new Error('sin conexión');
    }
    return this.queue;
  }

  async submitReview(review: ReviewRequest): Promise<void> {
    this.attempts.push(review);
    if (this.failNextSubmit) {
      this.failNextSubmit = false;
      throw new Error('error de red');
    }
    this.submitted.push(review);
  }
}

function setup() {
  const api = new FakeReviewApi();
  TestBed.configureTestingModule({
    providers: [{ provide: REVIEW_API, useValue: api }],
  });
  const session = TestBed.inject(ReviewSession);
  return { api, session };
}

describe('ReviewSession', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('carga la cola y expone la primera tarjeta', async () => {
    const { api, session } = setup();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八')];

    await session.load();

    expect(session.current()?.cardId).toBe(1);
    expect(session.current()?.word.hanzi).toBe('爱');
    expect(session.remaining()).toBe(2);
    expect(session.isRevealed()).toBe(false);
    expect(session.errorMessage()).toBeNull();
  });

  it('revela solo cuando hay tarjeta actual', async () => {
    const { api, session } = setup();
    session.reveal();
    expect(session.isRevealed()).toBe(false);

    api.queue = [makeCard(1, '爱')];
    await session.load();
    session.reveal();
    expect(session.isRevealed()).toBe(true);
  });

  it('muestra error si falla la carga', async () => {
    const { api, session } = setup();
    api.failLoad = true;

    await session.load();

    expect(session.current()).toBeNull();
    expect(session.errorMessage()).toBe('No se pudo cargar la cola de repaso.');
    expect(session.isLoading()).toBe(false);
  });

  it('calificar envía el repaso, avanza y oculta la respuesta', async () => {
    const { api, session } = setup();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八')];
    await session.load();
    session.reveal();
    session.markAudioPlayed();

    await session.rate(3);

    expect(api.submitted).toHaveLength(1);
    const review = api.submitted[0];
    expect(review.cardId).toBe(1);
    expect(review.rating).toBe(3);
    expect(review.audioPlayed).toBe(true);
    expect(review.clientReviewId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(review.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(session.current()?.cardId).toBe(2);
    expect(session.isRevealed()).toBe(false);
    expect(session.remaining()).toBe(1);
  });

  it('calcula durationMs desde que se mostró la tarjeta', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T18:00:00Z'));
    const { api, session } = setup();
    api.queue = [makeCard(1, '爱')];
    await session.load();
    vi.advanceTimersByTime(1250);

    await session.rate(4);

    expect(api.submitted[0].durationMs).toBe(1250);
  });

  it('reintentar un repaso fallido reutiliza el mismo clientReviewId', async () => {
    const { api, session } = setup();
    api.queue = [makeCard(1, '爱')];
    await session.load();
    api.failNextSubmit = true;

    await session.rate(3);
    expect(session.errorMessage()).toBe('No se pudo guardar el repaso. Inténtalo de nuevo.');
    expect(session.current()?.cardId).toBe(1);
    expect(api.submitted).toHaveLength(0);

    await session.rate(3);

    expect(api.attempts).toHaveLength(2);
    expect(api.attempts[0].clientReviewId).toBe(api.attempts[1].clientReviewId);
    expect(api.submitted).toHaveLength(1);
    expect(session.current()).toBeNull();
    expect(session.errorMessage()).toBeNull();
  });
});
