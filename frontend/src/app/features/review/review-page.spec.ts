import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReviewPage, splitGloss } from './review-page';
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
  it('muestra la barra de navegación con marca, modos y nivel HSK', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { el } = await setup(api);

    const navbar = el.querySelector('header.navbar')!;
    const brand = navbar.querySelector('.navbar__brand')!;
    expect(brand.textContent).toBe('chineseLearn');
    expect(brand.parentElement?.firstElementChild).toBe(brand);

    const modes = navbar.querySelector('nav.navbar__modes')!;
    expect(modes.getAttribute('aria-label')).toBe('Modos de estudio');
    const active = modes.querySelector('.mode--active')!;
    expect(active.textContent?.trim()).toBe('Repaso');
    expect(active.getAttribute('aria-current')).toBe('page');
    const upcoming = modes.querySelector<HTMLButtonElement>('button.mode')!;
    expect(upcoming.textContent).toContain('Producción');
    expect(upcoming.disabled).toBe(true);

    const inner = navbar.querySelector('.navbar__inner')!;
    expect(inner).not.toBeNull();
    const level = navbar.querySelector('.navbar__level')!;
    expect(inner.lastElementChild).toBe(level);
    expect(level.textContent).toContain('Nivel');
    expect(level.textContent).toContain('HSK 1');
  });

  it('separa la barra de navegación del cuerpo de la página', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { el } = await setup(api);

    const review = el.querySelector('main.review')!;
    const navbar = review.querySelector(':scope > header.navbar')!;
    const body = review.querySelector(':scope > .review__body')!;
    expect(navbar.contains(body)).toBe(false);
    expect(body.contains(el.querySelector('.session'))).toBe(true);
    expect(body.querySelector('article.card')).not.toBeNull();
    expect(el.querySelector('.hint-touch')?.textContent).toContain('Toca el carácter');
    expect(el.querySelector('.hint-click')?.textContent).toContain('Haz clic en el carácter');
  });

  it('muestra la barra de navegación también sin tarjetas', async () => {
    const api = new FakeReviewApi();
    const { el } = await setup(api);

    expect(el.querySelector('header.navbar .navbar__brand')?.textContent).toBe('chineseLearn');
    expect(el.querySelector('header.navbar .navbar__level-value')?.textContent).toBe('HSK 1');
    expect(el.querySelector('app-session-panel')).toBeNull();
  });

  it('muestra el panel de progreso fuera del cuerpo y plegado a la derecha', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八')];
    const { fixture, el } = await setup(api);

    expect(el.querySelector('.session__top')).toBeNull();
    expect(el.querySelector('.review__body app-session-panel')).toBeNull();
    expect(el.querySelector('app-session-panel')?.parentElement?.classList.contains('review')).toBe(true);

    const tab = el.querySelector<HTMLButtonElement>('[data-testid="panel-toggle"]')!;
    expect(tab.getAttribute('aria-expanded')).toBe('false');
    expect(tab.getAttribute('aria-controls')).toBe('session-panel');
    expect(tab.querySelector('.panel__tab-count')?.textContent).toBe('2');
    expect(tab.getAttribute('aria-label')).toContain('Quedan 2');

    const ring = tab.querySelector('[role="progressbar"]')!;
    expect(ring.getAttribute('aria-valuenow')).toBe('1');
    expect(ring.getAttribute('aria-valuemax')).toBe('2');
    expect(ring.getAttribute('aria-valuetext')).toBe('1 de 2');

    tab.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="panel-toggle"]')).toBeNull();
    const card = el.querySelector('.panel__card')!;
    expect(card).not.toBeNull();
    expect(card.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('1');
    expect(card.querySelector('.panel__count strong')?.textContent).toBe('2');
    expect(card.querySelector('.panel__position')?.textContent?.trim()).toBe('Tarjeta 1 de 2');
    expect(card.querySelector('.ring__value')?.textContent?.trim()).toBe('50%');
    expect(card.querySelector<HTMLButtonElement>('.panel__back')?.disabled).toBe(true);

    el.querySelector<HTMLButtonElement>('[data-testid="panel-close"]')!.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="panel-toggle"]')).not.toBeNull();
    expect(el.querySelector('.panel__card')).toBeNull();
  });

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
    expect(el.querySelector('[data-testid="dictionary"]')).toBeNull();
    expect(el.querySelector('.panel__tab-count')?.textContent).toBe('1');
    expect(el.querySelector('[data-testid="panel-toggle"]')?.getAttribute('aria-label')).toContain('Quedan 1');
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

  it('muestra el progreso de la cola cargada en el panel', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八', { pinyinToned: 'bā', glossEn: 'eight' })];
    const { fixture, el } = await setup(api);

    el.querySelector<HTMLButtonElement>('[data-testid="panel-toggle"]')!.click();
    fixture.detectChanges();
    const bar = el.querySelector('.panel__card')!;
    expect(bar.querySelector<HTMLElement>('.bar span')!.style.transform).toBe('scaleX(0.5)');

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-rating="3"]')!.click();
    await settle(fixture);

    const ring = el.querySelector('.panel__card [role="progressbar"]')!;
    expect(ring.getAttribute('aria-valuenow')).toBe('2');
    expect(el.querySelector<HTMLElement>('.panel__card .bar span')!.style.transform).toBe('scaleX(1)');
    expect(el.querySelector('.panel__card .ring__value')?.textContent?.trim()).toBe('100%');
  });

  it('muestra el estado vacío cuando no hay tarjetas', async () => {
    const api = new FakeReviewApi();
    const { el } = await setup(api);

    expect(el.textContent).toContain('No hay tarjetas para repasar ahora');
    expect(el.querySelector('[data-testid="front"]')).toBeNull();
  });

  it('en la tarjeta deja el significado principal y dos secundarias; el resto va al diccionario', async () => {
    const api = new FakeReviewApi();
    api.queue = [
      makeCard(1, '多', {
        glossEn:
          'many; much; more; a lot of; too many; in excess; (after a numeral) ... odd; how (to what extent) (Taiwan pr. [duo2]); (bound form) multi-; poly-',
      }),
    ];
    const { fixture, el } = await setup(api);
    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    const card = el.querySelector('article.card')!;
    expect(card.querySelector('[data-testid="gloss"]')?.textContent).toBe('many');
    expect(card.querySelector('[data-testid="gloss-alt"]')?.textContent).toBe('much · more');
    expect(card.textContent).not.toContain('poly-');

    const dictionary = el.querySelector('[data-testid="dictionary"]')!;
    expect(dictionary.closest('article')).toBeNull();
    expect(dictionary.querySelector('summary')?.textContent).toContain('todas las acepciones (10)');
    expect(dictionary.querySelectorAll('li')).toHaveLength(10);
    expect(dictionary.textContent).toContain('poly-');
  });

  it('muestra el clasificador solo en el diccionario', async () => {
    const api = new FakeReviewApi();
    api.queue = [
      makeCard(1, '爸爸', { pinyinToned: 'bàba', glossEn: '(coll.) father; dad (CL:位[wei4])' }),
    ];
    const { fixture, el } = await setup(api);
    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    const card = el.querySelector('article.card')!;
    expect(card.textContent).not.toContain('CL:');
    expect(card.querySelector('[data-testid="gloss-alt"]')?.textContent).toBe('dad');
    const dictionary = el.querySelector('[data-testid="dictionary"]')!;
    expect(dictionary.querySelector('.dictionary__classifier')?.textContent).toContain('位[wei4]');
  });
});

describe('splitGloss', () => {
  it('extrae el CL suelto y conserva "classifier for..." como acepción', () => {
    const withDirect = splitGloss('daytime; day; CL:個|个[ge4]');
    expect(withDirect?.secondary).toEqual(['day']);
    expect(withDirect?.all).toEqual(['daytime', 'day']);
    expect(withDirect?.classifiers).toEqual(['個|个[ge4]']);

    const withClassifierSense = splitGloss('point; classifier for small amounts');
    expect(withClassifierSense?.all).toEqual(['point', 'classifier for small amounts']);
    expect(withClassifierSense?.classifiers).toEqual([]);
  });
});
