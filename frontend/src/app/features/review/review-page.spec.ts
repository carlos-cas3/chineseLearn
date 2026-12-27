import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ReviewPage, splitGloss } from './review-page';
import { REVIEW_API, ReviewApi } from '../../core/ports/review-api';
import { DueCard, ReviewRequest, Word } from '../../core/domain/models';
import { provideRouter } from '@angular/router';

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
    providers: [{ provide: REVIEW_API, useValue: api }, provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(ReviewPage);
  fixture.detectChanges();
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

function openDictionary(el: HTMLElement, fixture: ComponentFixture<ReviewPage>): void {
  if (el.querySelector('[data-testid="show-answer"]')) {
    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();
  }
  el.querySelector<HTMLButtonElement>('[data-testid="card-actions-toggle"]')!.click();
  fixture.detectChanges();
  el.querySelector<HTMLButtonElement>('[data-action="dictionary"]')!.click();
  fixture.detectChanges();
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
    expect(active.getAttribute('href')).toBe('/review');
    const upcoming = modes.querySelector<HTMLButtonElement>('button.mode')!;
    expect(upcoming.textContent).toContain('Producción');
    expect(upcoming.disabled).toBe(true);

    const inner = navbar.querySelector('.navbar__inner')!;
    expect(inner).not.toBeNull();
    const level = navbar.querySelector('.navbar__level')!;
    const end = inner.lastElementChild!;
    expect(end.classList.contains('navbar__end')).toBe(true);
    expect(end.querySelector('.navbar__level')).toBe(level);
    const settings = end.querySelector<HTMLAnchorElement>('[data-testid="settings-toggle"]')!;
    expect(settings.getAttribute('href')).toBe('/settings');
    expect(settings.getAttribute('title')).toBe('Ajustes y preferencias');
    expect(settings.getAttribute('aria-label')).toBe('Ajustes y preferencias');
    expect(settings.textContent?.trim()).toBe('');
    expect(settings.querySelector('svg')).not.toBeNull();
    expect(level.textContent).toContain('Nivel');
    expect(level.textContent).toContain('HSK 1');
  });

  it('separa la cabecera del cuerpo de la página', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { el } = await setup(api);

    const navbar = el.querySelector(':scope > app-topbar header.navbar')!;
    const review = el.querySelector(':scope > main.review')!;
    expect(navbar).not.toBeNull();
    expect(review).not.toBeNull();
    expect(navbar.contains(review)).toBe(false);
    expect(review.contains(navbar)).toBe(false);
    const body = review.querySelector(':scope > .review__body')!;
    expect(body.contains(el.querySelector('.session'))).toBe(true);
    expect(body.querySelector('article.card')).not.toBeNull();
    const show = el.querySelector<HTMLButtonElement>('[data-testid="show-answer"]')!;
    expect(show.textContent).toContain('Mostrar respuesta');
    expect(show.querySelector('.card__key')?.textContent).toBe('Espacio');
    expect(el.querySelector('.hint-touch')).toBeNull();
  });

  it('coloca el botón de acciones fuera de la tarjeta y muestra el diccionario solo al revelar', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);

    const card = el.querySelector('article.card')!;
    const actions = el.querySelector('app-card-actions')!;
    expect(actions).not.toBeNull();
    expect(card.contains(actions)).toBe(false);
    expect(card.nextElementSibling?.classList.contains('stage__dictionary')).toBe(true);
    expect(actions.previousElementSibling?.classList.contains('stage__dictionary')).toBe(true);
    expect(actions.classList.contains('stage__actions')).toBe(true);

    const toggle = el.querySelector<HTMLButtonElement>('[data-testid="card-actions-toggle"]')!;
    expect(toggle.getAttribute('aria-haspopup')).toBe('menu');
    expect(toggle.getAttribute('aria-controls')).toBe('card-actions-menu');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Acciones de la tarjeta');

    const menu = el.querySelector<HTMLElement>('[data-testid="card-actions-menu"]')!;
    expect(menu.getAttribute('role')).toBe('menu');
    expect(menu.hasAttribute('inert')).toBe(true);
    const items = () => Array.from(menu.querySelectorAll<HTMLButtonElement>('[data-testid="card-action"]'));
    expect(items()).toHaveLength(3);
    expect(items().map((item) => item.getAttribute('aria-label'))).toEqual(['Marcar', 'Editar', 'Eliminar']);
    expect(items().every((item) => item.getAttribute('role') === 'menuitem')).toBe(true);
    expect(items().map((item) => item.getAttribute('data-slot'))).toEqual(['0', '1', '2']);
    expect(el.querySelector('[data-action="dictionary"]')).toBeNull();

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Cerrar acciones de la tarjeta');
    expect(menu.hasAttribute('inert')).toBe(false);
    toggle.click();
    fixture.detectChanges();

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();
    toggle.click();
    fixture.detectChanges();
    expect(items()).toHaveLength(4);
    expect(items().map((item) => item.getAttribute('aria-label'))).toEqual([
      'Diccionario',
      'Marcar',
      'Editar',
      'Eliminar',
    ]);
    expect(items().map((item) => item.getAttribute('role'))).toEqual([
      'menuitemcheckbox',
      'menuitem',
      'menuitem',
      'menuitem',
    ]);
    expect(items()[0].getAttribute('aria-checked')).toBe('false');
    expect(items()[0].getAttribute('data-action')).toBe('dictionary');
    expect(items()[0].querySelector('svg')).not.toBeNull();
    expect(items().map((item) => item.getAttribute('data-slot'))).toEqual(['0', '1', '2', '3']);
    expect(el.querySelector('.actions')?.getAttribute('data-count')).toBe('4');

    items()[0].click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(menu.hasAttribute('inert')).toBe(true);

    toggle.click();
    fixture.detectChanges();
    const book = el.querySelector<HTMLButtonElement>('[data-action="dictionary"]')!;
    expect(book.getAttribute('aria-checked')).toBe('true');
    expect(book.classList.contains('actions__item--active')).toBe(true);
  });

  it('cierra el menú de acciones con Escape o al pulsar fuera', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);

    const toggle = el.querySelector<HTMLButtonElement>('[data-testid="card-actions-toggle"]')!;
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('cierra el menú de acciones al pasar a la siguiente tarjeta', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八', { pinyinToned: 'bā', glossEn: 'eight' })];
    const { fixture, el } = await setup(api);

    const toggle = el.querySelector<HTMLButtonElement>('[data-testid="card-actions-toggle"]')!;
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-rating="3"]')!.click();
    await settle(fixture);

    expect(el.querySelector('[data-testid="card-actions-toggle"]')?.getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('construye la página con etiquetas semánticas y declara el idioma de cada texto', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);

    const skip = el.querySelector<HTMLAnchorElement>('a.skip-link')!;
    expect(skip.getAttribute('href')).toBe('#repaso');

    const header = el.querySelector(':scope > app-topbar header.navbar')!;
    const main = el.querySelector(':scope > main.review')!;
    expect(main.id).toBe('repaso');
    expect(header.closest('app-topbar')?.parentElement).toBe(el);
    expect(el.querySelector('h1.sr-only')?.textContent).toBe('Repaso de vocabulario HSK 1');

    const brand = header.querySelector('p.navbar__brand')!;
    expect(brand.parentElement?.firstElementChild).toBe(brand);
    const level = header.querySelector('dl.navbar__level')!;
    expect(level.querySelector('dt.navbar__level-label')?.textContent).toBe('Nivel');
    expect(level.querySelector('dd.navbar__level-value')?.textContent).toBe('HSK 1');
    expect(header.querySelector('nav.navbar__modes')).not.toBeNull();

    const article = main.querySelector('article.card')!;
    expect(article.getAttribute('aria-label')).toBe('Tarjeta: 爱');
    expect(article.querySelector('.card__hanzi')?.getAttribute('lang')).toBe('zh-Hans');
    expect(article.querySelector('.card__pinyin')?.getAttribute('lang')).toBe('zh-Latn-pinyin');
    expect(article.querySelector('.card__back')?.tagName).toBe('SECTION');
    expect(article.querySelector('.ratings')?.tagName).toBe('DIV');
    expect(article.querySelector('.ratings')?.getAttribute('role')).toBe('group');
    expect(main.querySelector('aside.dictionary-card')?.getAttribute('aria-label')).toBe('Diccionario');
    expect(main.querySelector('[data-testid="dictionary-panel"]')?.hasAttribute('inert')).toBe(true);

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();
    expect(article.querySelector('.card__gloss-main')?.getAttribute('lang')).toBe('en');
    expect(main.querySelector('.dictionary-card__senses')?.getAttribute('lang')).toBe('en');

    el.querySelector<HTMLButtonElement>('[data-testid="drawer-toggle"]')!.click();
    fixture.detectChanges();
    const dialog = el.querySelector('.drawer')!;
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector('hgroup.drawer__heading h2#session-drawer-title')?.textContent).toBe(
      'Progreso',
    );
    expect(dialog.querySelector('section.drawer__summary')).not.toBeNull();
    expect(dialog.querySelector('.drawer__head')?.tagName).toBe('DIV');
    expect(dialog.querySelector('.drawer__foot')?.tagName).toBe('DIV');
  });

  it('muestra la barra de navegación también sin tarjetas', async () => {
    const api = new FakeReviewApi();
    const { el } = await setup(api);

    expect(el.querySelector('header.navbar .navbar__brand')?.textContent).toBe('chineseLearn');
    expect(el.querySelector('header.navbar .navbar__level-value')?.textContent).toBe('HSK 1');
    expect(el.querySelector('app-session-drawer')).toBeNull();
  });

  it('muestra el drawer de progreso cerrado como asa lateral y lo despliega', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八')];
    const { fixture, el } = await setup(api);

    expect(el.querySelector('.session__top')).toBeNull();
    expect(el.querySelector('.review__body app-session-drawer')).toBeNull();
    expect(el.querySelector('app-session-drawer')?.parentElement?.classList.contains('review')).toBe(true);

    const handle = el.querySelector<HTMLButtonElement>('[data-testid="drawer-toggle"]')!;
    expect(handle.getAttribute('aria-expanded')).toBe('false');
    expect(handle.getAttribute('aria-controls')).toBe('session-drawer');
    expect(handle.getAttribute('aria-haspopup')).toBe('dialog');
    expect(handle.getAttribute('aria-label')).toContain('Quedan 2');
    expect(handle.querySelector('.drawer__handle-percent')?.textContent).toBe('50%');
    expect(handle.querySelector('.drawer__handle-label')?.textContent).toBe('Progreso');
    expect(handle.querySelector<HTMLElement>('.drawer__gauge span')?.style.height).toBe('50%');
    expect(el.querySelector('.drawer')).toBeNull();
    expect(el.querySelector('.drawer__scrim')).toBeNull();

    const dock = el.querySelector<HTMLButtonElement>('[data-testid="drawer-dock-toggle"]')!;
    expect(dock).not.toBeNull();
    expect(dock.getAttribute('aria-controls')).toBe('session-drawer');
    expect(dock.getAttribute('aria-label')).toContain('Quedan 2');
    expect(dock.querySelector('.drawer__dock-pct')?.textContent).toBe('50%');
    expect(dock.querySelector('.drawer__dock-count')?.textContent?.trim()).toBe('Quedan 2');
    expect(dock.querySelector<HTMLElement>('.drawer__dock-track span')?.style.transform).toBe('scaleX(0.5)');

    handle.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="drawer-toggle"]')).toBeNull();
    expect(el.querySelector('.drawer__scrim')).not.toBeNull();
    const drawer = el.querySelector('.drawer')!;
    expect(drawer.tagName).toBe('DIALOG');
    expect(drawer.hasAttribute('open')).toBe(true);
    expect(drawer.getAttribute('aria-modal')).toBe('true');
    expect(drawer.getAttribute('aria-labelledby')).toBe('session-drawer-title');
    expect(drawer.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('1');
    expect(drawer.querySelector('[role="progressbar"]')?.getAttribute('aria-valuemax')).toBe('2');
    expect(drawer.querySelector('[role="progressbar"]')?.getAttribute('aria-valuetext')).toBe('1 de 2');
    expect(drawer.querySelector('.ring__value')?.textContent?.trim()).toBe('50%');
    expect(drawer.querySelector('.drawer__count strong')?.textContent).toBe('2');
    expect(drawer.querySelector('.drawer__position')?.textContent?.trim()).toBe('Tarjeta 1 de 2');
    expect(drawer.querySelector('[data-testid="bar-percent"]')?.textContent).toBe('50%');
    expect(drawer.querySelector('.drawer__bar-row .bar span')).not.toBeNull();
    expect(Array.from(drawer.querySelectorAll('.drawer__facts dd')).map((d) => d.textContent?.trim())).toEqual([
      '2',
      '0',
      '2',
    ]);
    expect(drawer.querySelector<HTMLButtonElement>('.drawer__back')?.disabled).toBe(true);

    el.querySelector<HTMLButtonElement>('[data-testid="drawer-close"]')!.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="drawer-toggle"]')).not.toBeNull();
    expect(el.querySelector('.drawer')).toBeNull();
    expect(el.querySelector('.drawer__scrim')).toBeNull();
  });

  it('cierra el drawer al pulsar el fondo atenuado', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);

    el.querySelector<HTMLButtonElement>('[data-testid="drawer-dock-toggle"]')!.click();
    fixture.detectChanges();
    expect(el.querySelector('.drawer')).not.toBeNull();

    el.querySelector<HTMLElement>('[data-testid="drawer-scrim"]')!.click();
    fixture.detectChanges();

    expect(el.querySelector('.drawer')).toBeNull();
    expect(el.querySelector('[data-testid="drawer-dock-toggle"]')).not.toBeNull();
  });

  it('oculta el reverso antes de revelar pero lo reserva para no cambiar el tamaño', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { el } = await setup(api);

    const card = el.querySelector('article.card')!;
    expect(el.textContent).toContain('爱');
    expect(card.querySelector('.card__hanzi')?.textContent).toBe('爱');
    expect(el.textContent).not.toContain('Toca el carácter');
    expect(el.textContent).not.toContain('Haz clic');

    const reveal = card.querySelector('.card__reveal')!;
    expect(reveal.getAttribute('aria-hidden')).toBe('true');
    expect(reveal.hasAttribute('inert')).toBe(true);
    expect(reveal.querySelector('[data-testid="pinyin"]')?.textContent).toBe('ài');
    expect(reveal.querySelector('[data-testid="gloss"]')?.textContent).toBe('to love');
    expect(reveal.querySelectorAll('[data-rating]')).toHaveLength(4);

    const show = card.querySelector('[data-testid="show-answer"]')!;
    expect(show.closest('.card__reveal')).toBeNull();
    expect(card.querySelector('.card__body > .card__show')).toBe(show);
    expect(card.querySelector('.card__body > .card__reveal')).toBe(reveal);
    expect(el.querySelector('[data-testid="dictionary-panel"]')?.hasAttribute('inert')).toBe(true);
    expect(el.querySelector('[data-testid="dictionary-panel"]')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.stage')?.classList.contains('stage--split')).toBe(false);
  });

  it('al tocar el frente revela pinyin, glosa y los cuatro botones', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="pinyin"]')?.textContent).toContain('ài');
    expect(el.querySelector('[data-testid="gloss"]')?.textContent).toContain('to love');
    const reveal = el.querySelector('.card__reveal')!;
    expect(reveal.hasAttribute('aria-hidden')).toBe(false);
    expect(reveal.hasAttribute('inert')).toBe(false);
    expect(el.querySelector('[data-testid="show-answer"]')).toBeNull();
    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-rating]'));
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Otra vez', 'Difícil', 'Bien', 'Fácil']);
  });

  it('usa una escala menor cuando el hanzi tiene tres caracteres', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '没关系')];
    const { el } = await setup(api);

    const front = el.querySelector('.card__front')!;
    expect(front.classList.contains('card__front--wide')).toBe(true);
    expect(front.querySelector('.card__hanzi')?.textContent).toBe('没关系');
  });

  it('revela con el botón Mostrar respuesta y con Espacio; califica con 1–4 y flechas', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八', { pinyinToned: 'bā', glossEn: 'eight' })];
    const { fixture, el } = await setup(api);

    el.querySelector<HTMLButtonElement>('[data-testid="show-answer"]')!.click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="pinyin"]')?.textContent).toContain('ài');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement).toBe(el.querySelector('[data-rating="1"]'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement).toBe(el.querySelector('[data-rating="2"]'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(document.activeElement).toBe(el.querySelector('[data-rating="1"]'));

    document.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
    await settle(fixture);
    expect(api.submitted).toHaveLength(1);
    expect(api.submitted[0].rating).toBe(3);
    expect(el.querySelector('.card__hanzi')?.textContent).toBe('八');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="pinyin"]')?.textContent).toBe('bā');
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
    expect(el.querySelector('.card__hanzi')?.textContent).toBe('八');
    expect(el.querySelector('.card__reveal')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.card__reveal')?.hasAttribute('inert')).toBe(true);
    expect(el.querySelector('[data-testid="dictionary-panel"]')?.hasAttribute('inert')).toBe(true);
    expect(el.querySelector('[data-testid="dictionary-panel"]')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.stage')?.classList.contains('stage--split')).toBe(false);
    expect(el.querySelector('.drawer__handle')?.getAttribute('aria-label')).toContain('Quedan 1');
    expect(el.querySelector('.drawer__handle')?.getAttribute('aria-label')).toContain('100%');
    expect(el.querySelector('.drawer__dock-count')?.textContent?.trim()).toBe('Quedan 1');
    expect(el.querySelector('[data-testid="drawer-dock-toggle"]')?.getAttribute('aria-label')).toContain('100%');
  });

  it('muestra los iconos de audio deshabilitados si audioUrl es nula', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);
    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    const normal = el.querySelector<HTMLButtonElement>('[data-testid="audio"]')!;
    const slow = el.querySelector<HTMLButtonElement>('[data-testid="audio-slow"]')!;
    expect(normal).not.toBeNull();
    expect(slow).not.toBeNull();
    expect(normal.querySelector('svg')).not.toBeNull();
    expect(slow.querySelector('svg')).not.toBeNull();
    expect(normal.disabled).toBe(true);
    expect(slow.disabled).toBe(true);
    expect(normal.getAttribute('title')).toBe('Audio no disponible');
    expect(slow.getAttribute('title')).toBe('Audio no disponible');
    expect(normal.textContent?.trim()).toBe('Escuchar');
    expect(slow.textContent?.trim()).toBe('Lento');
    expect(normal.classList.contains('card__audio--playing')).toBe(false);
  });

  it('muestra botón de audio si la palabra tiene audioUrl', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱', { audioUrl: 'audio/hsk1/0001.mp3' })];
    const { fixture, el } = await setup(api);
    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    const normal = el.querySelector<HTMLButtonElement>('[data-testid="audio"]');
    const slow = el.querySelector<HTMLButtonElement>('[data-testid="audio-slow"]');
    expect(normal).not.toBeNull();
    expect(slow).not.toBeNull();
    expect(normal?.querySelector('svg')).not.toBeNull();
    expect(slow?.querySelector('svg')).not.toBeNull();
    expect(normal?.disabled).toBe(false);
    expect(slow?.disabled).toBe(false);
    expect(normal?.textContent?.trim()).toBe('Escuchar');
    expect(slow?.textContent?.trim()).toBe('Lento');
    expect(normal?.getAttribute('aria-label')).toBe('Escuchar pronunciación');
    expect(slow?.getAttribute('aria-label')).toBe('Escuchar más lento (0.7×)');
    expect(normal?.getAttribute('title')).toContain('repetir');
    expect(slow?.getAttribute('title')).toContain('repetir');
    expect(normal?.classList.contains('card__audio--playing')).toBe(false);
    expect(slow?.classList.contains('card__audio--playing')).toBe(false);
  });

  it('reproduce normal o lento, marca el botón que suena y permite repetir', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱', { audioUrl: 'audio/hsk1/0001.mp3' })];
    const { fixture, el } = await setup(api);
    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();

    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    const normal = el.querySelector<HTMLButtonElement>('[data-testid="audio"]')!;
    const slow = el.querySelector<HTMLButtonElement>('[data-testid="audio-slow"]')!;

    slow.click();
    fixture.detectChanges();
    expect(slow.classList.contains('card__audio--playing')).toBe(true);
    expect(normal.classList.contains('card__audio--playing')).toBe(false);
    expect(play).toHaveBeenCalledTimes(1);

    normal.click();
    fixture.detectChanges();
    expect(normal.classList.contains('card__audio--playing')).toBe(true);
    expect(slow.classList.contains('card__audio--playing')).toBe(false);
    expect(play).toHaveBeenCalledTimes(2);

    normal.click();
    fixture.detectChanges();
    expect(normal.classList.contains('card__audio--playing')).toBe(true);
    expect(slow.classList.contains('card__audio--playing')).toBe(false);
    expect(play).toHaveBeenCalledTimes(3);

    play.mockRestore();
    pause.mockRestore();
  });

  it('muestra el progreso de la cola cargada en el drawer', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八', { pinyinToned: 'bā', glossEn: 'eight' })];
    const { fixture, el } = await setup(api);

    el.querySelector<HTMLButtonElement>('[data-testid="drawer-toggle"]')!.click();
    fixture.detectChanges();
    const bar = el.querySelector('.drawer')!;
    expect(bar.querySelector<HTMLElement>('.bar span')!.style.transform).toBe('scaleX(0.5)');

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-rating="3"]')!.click();
    await settle(fixture);

    const ring = el.querySelector('.drawer [role="progressbar"]')!;
    expect(ring.getAttribute('aria-valuenow')).toBe('2');
    expect(el.querySelector<HTMLElement>('.drawer .bar span')!.style.transform).toBe('scaleX(1)');
    expect(el.querySelector('.drawer .ring__value')?.textContent?.trim()).toBe('100%');
    expect(el.querySelector('[data-testid="bar-percent"]')?.textContent).toBe('100%');
    expect(Array.from(el.querySelectorAll('.drawer__facts dd')).map((d) => d.textContent?.trim())).toEqual([
      '2',
      '1',
      '1',
    ]);
  });

  it('muestra el estado vacío cuando no hay tarjetas', async () => {
    const api = new FakeReviewApi();
    const { el } = await setup(api);

    expect(el.textContent).toContain('No hay tarjetas para repasar ahora');
    expect(el.querySelector('section.empty')).not.toBeNull();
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

    openDictionary(el, fixture);
    const dictionary = el.querySelector('[data-testid="dictionary"]')!;
    expect(dictionary.closest('article')).toBeNull();
    expect(dictionary.querySelectorAll('li')).toHaveLength(10);
    expect(dictionary.querySelector('.dictionary-card__count')?.textContent).toContain('10 acepciones');
    expect(dictionary.textContent).toContain('poly-');
  });

  it('muestra el clasificador solo en el diccionario', async () => {
    const api = new FakeReviewApi();
    api.queue = [
      makeCard(1, '爸爸', { pinyinToned: 'bàba', glossEn: '(coll.) father; dad (CL:位[wei4])' }),
    ];
    const { fixture, el } = await setup(api);

    openDictionary(el, fixture);
    const card = el.querySelector('article.card')!;
    expect(card.textContent).not.toContain('CL:');
    expect(card.querySelector('[data-testid="gloss-alt"]')?.textContent).toBe('dad');
    const dictionary = el.querySelector('[data-testid="dictionary"]')!;
    expect(dictionary.querySelector('.dictionary-card__classifier')?.textContent).toContain('位[wei4]');
  });

  it('abre el diccionario con la acción del libro: la tarjeta pasa a dos columnas y el panel se muestra', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱')];
    const { fixture, el } = await setup(api);

    const body = el.querySelector('.review__body')!;
    const stage = el.querySelector('.stage')!;
    const card = el.querySelector('article.card')!;
    const actions = el.querySelector('app-card-actions')!;
    const panel = el.querySelector<HTMLElement>('[data-testid="dictionary-panel"]')!;
    expect(stage.classList.contains('stage--split')).toBe(false);
    expect(body.classList.contains('review__body--split')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(true);
    expect(panel.getAttribute('aria-hidden')).toBe('true');
    expect(card.nextElementSibling).toBe(panel);
    expect(panel.nextElementSibling).toBe(actions);

    const toggle = el.querySelector<HTMLButtonElement>('[data-testid="card-actions-toggle"]')!;
    toggle.click();
    fixture.detectChanges();
    expect(Array.from(el.querySelectorAll('[data-testid="card-action"]')).map((item) => item.getAttribute('aria-label'))).toEqual([
      'Marcar',
      'Editar',
      'Eliminar',
    ]);
    expect(el.querySelector('[data-action="dictionary"]')).toBeNull();
    toggle.click();
    fixture.detectChanges();

    openDictionary(el, fixture);

    expect(stage.classList.contains('stage--split')).toBe(true);
    expect(body.classList.contains('review__body--split')).toBe(true);
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(panel.hasAttribute('aria-hidden')).toBe(false);
    expect(el.querySelector('.card__reveal')?.hasAttribute('aria-hidden')).toBe(false);
    expect(el.querySelector('[data-testid="dictionary"]')?.querySelectorAll('li')).toHaveLength(1);
    expect(el.querySelector('[data-testid="card-actions-menu"]')?.hasAttribute('inert')).toBe(true);

    el.querySelector<HTMLButtonElement>('[data-testid="card-actions-toggle"]')!.click();
    fixture.detectChanges();
    const book = el.querySelector<HTMLButtonElement>('[data-action="dictionary"]')!;
    expect(book.getAttribute('aria-checked')).toBe('true');
    book.click();
    fixture.detectChanges();

    expect(stage.classList.contains('stage--split')).toBe(false);
    expect(body.classList.contains('review__body--split')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(true);
    expect(panel.getAttribute('aria-hidden')).toBe('true');
  });

  it('cierra el diccionario con su botón, con Escape y al pasar a la siguiente tarjeta', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱'), makeCard(2, '八', { pinyinToned: 'bā', glossEn: 'eight' })];
    const { fixture, el } = await setup(api);

    openDictionary(el, fixture);
    expect(el.querySelector('.stage')?.classList.contains('stage--split')).toBe(true);
    const scrim = el.querySelector<HTMLElement>('[data-testid="dictionary-scrim"]')!;
    expect(scrim).not.toBeNull();
    scrim.click();
    fixture.detectChanges();
    expect(el.querySelector('.stage')?.classList.contains('stage--split')).toBe(false);
    expect(el.querySelector('[data-testid="dictionary-scrim"]')).toBeNull();
    expect(el.querySelector('[data-testid="dictionary-panel"]')?.hasAttribute('inert')).toBe(true);

    openDictionary(el, fixture);
    el.querySelector<HTMLButtonElement>('[data-testid="dictionary-close"]')!.click();
    fixture.detectChanges();
    expect(el.querySelector('.stage')?.classList.contains('stage--split')).toBe(false);
    expect(el.querySelector('[data-testid="dictionary-panel"]')?.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(el.querySelector('[data-testid="card-actions-toggle"]'));

    openDictionary(el, fixture);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(el.querySelector('.stage')?.classList.contains('stage--split')).toBe(false);

    openDictionary(el, fixture);
    el.querySelector<HTMLButtonElement>('[data-rating="3"]')!.click();
    await settle(fixture);
    expect(el.querySelector('.card__hanzi')?.textContent).toBe('八');
    expect(el.querySelector('.stage')?.classList.contains('stage--split')).toBe(false);
    expect(el.querySelector('[data-testid="dictionary-panel"]')?.hasAttribute('inert')).toBe(true);
    expect(el.querySelector('[data-action="dictionary"]')).toBeNull();
  });

  it('deshabilita la acción del diccionario si la palabra no tiene glosa', async () => {
    const api = new FakeReviewApi();
    api.queue = [makeCard(1, '爱', { glossEn: null })];
    const { fixture, el } = await setup(api);

    el.querySelector<HTMLButtonElement>('[data-testid="front"]')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-testid="card-actions-toggle"]')!.click();
    fixture.detectChanges();
    const book = el.querySelector<HTMLButtonElement>('[data-action="dictionary"]')!;
    expect(book.disabled).toBe(true);
    expect(book.getAttribute('aria-checked')).toBe('false');

    book.click();
    fixture.detectChanges();
    expect(el.querySelector('.stage')?.classList.contains('stage--split')).toBe(false);
    expect(el.querySelector('[data-testid="dictionary"]')).toBeNull();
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
