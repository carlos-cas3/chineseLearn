import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReviewPage } from './review-page';
import { REVIEW_API, ReviewApi } from '../../core/ports/review-api';
import { DueCard, ReviewRequest, Word } from '../../core/domain/models';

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
  submitted: ReviewRequest[] = [];

  async getDueQueue(): Promise<DueCard[]> {
    return this.queue;
  }

  async submitReview(review: ReviewRequest): Promise<void> {
    this.submitted.push(review);
  }
}

async function settle(fixture: ComponentFixture<ReviewPage>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

async function setup(api: FakeReviewApi) {
  await TestBed.configureTestingModule({
    imports: [ReviewPage],
    providers: [{ provide: REVIEW_API, useValue: api }],
  }).compileComponents();
  const fixture = TestBed.createComponent(ReviewPage);
  fixture.detectChanges();
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('ReviewPage', () => {
  it('muestra solo el carácter antes de revelar', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { el } = await setup(api);

    expect(el.textContent).toContain('爱');
    expect(el.textContent).not.toContain('ài');
    expect(el.textContent).not.toContain('to love');
    expect(el.querySelectorAll('[data-rating]')).toHaveLength(0);
    expect(el.textContent).toContain('Toca el carácter');
  });

  it('al tocar el frente revela pinyin, glosa y los cuatro botones', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="pinyin"]')?.textContent).toContain('ài');
    expect(el.querySelector('[data-testid="gloss"]')?.textContent).toContain('to love');
    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-rating]'));
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Otra vez', 'Difícil', 'Bien', 'Fácil']);
  });

  it('calificar envía el repaso y pasa a la siguiente tarjeta', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八', { pinyinToned: 'bā', glossEn: 'eight' })];
    const { fixture, el } = await setup(api);

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-rating="3"]')!.click();
    await settle(fixture);

    expect(api.submitted).toHaveLength(1);
    expect(api.submitted[0].cardId).toBe(1);
    expect(api.submitted[0].rating).toBe(3);
    expect(el.textContent).toContain('八');
    expect(el.querySelector('[data-testid="pinyin"]')).toBeNull();
    expect(el.textContent).toContain('Quedan 1');
  });

  it('no muestra botón de audio si audioUrl es nula', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);
    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="audio"]')).toBeNull();
  });

  it('muestra botón de audio si la palabra tiene audioUrl', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱', { audioUrl: 'audio/hsk1/0001.mp3' })];
    const { fixture, el } = await setup(api);
    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="audio"]')).not.toBeNull();
  });

  it('muestra el estado vacío cuando no hay tarjetas', async () => {
    const api = new FakeReviewApi();
    const { el } = await setup(api);

    expect(el.textContent).toContain('No hay tarjetas para repasar ahora');
    expect(el.querySelector('[data-testid="front"]')).toBeNull();
  });
});
