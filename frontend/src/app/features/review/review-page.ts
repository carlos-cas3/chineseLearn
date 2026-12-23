import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { Rating } from '../../core/domain/models';
import { ReviewSession } from '../../application/review-session';

interface RatingOption {
  readonly rating: Rating;
  readonly label: string;
}

/** Glosa de CC-CEDICT (acepciones unidas con «; ») partida para leerla en la tarjeta. */
export interface GlossView {
  readonly main: string;
  readonly secondary: readonly string[];
  readonly all: readonly string[];
  readonly classifiers: readonly string[];
}

const SECONDARY_SHOWN = 2;

export function splitGloss(gloss: string | null | undefined): GlossView | null {
  if (!gloss) {
    return null;
  }
  const senses: string[] = [];
  const classifiers: string[] = [];
  for (const raw of gloss.split('; ')) {
    let sense = raw.trim();
    if (!sense) {
      continue;
    }
    // CC-CEDICT anota el clasificador como «(CL:位[wei4])» o como acepción «CL:個|个[ge4]».
    sense = sense
      .replace(/\s*\(CL:([^)]+)\)/g, (_match, value: string) => {
        classifiers.push(value.trim());
        return '';
      })
      .trim();
    const direct = /^CL:(.+)$/.exec(sense);
    if (direct) {
      classifiers.push(direct[1].trim());
      continue;
    }
    if (sense) {
      senses.push(sense);
    }
  }
  const [main = '', ...rest] = senses;
  if (!main) {
    return null;
  }
  return {
    main,
    secondary: rest.slice(0, SECONDARY_SHOWN),
    all: senses,
    classifiers,
  };
}

@Component({
  selector: 'app-review-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="review">
      <header class="navbar">
        <div class="navbar__inner">
          <div class="navbar__brand">chinese<span>Learn</span></div>
          <nav class="navbar__modes" aria-label="Modos de estudio">
            <span class="mode mode--active" aria-current="page">Repaso</span>
            <button
              type="button"
              class="mode"
              disabled
              title="Producción: próximamente (fase 2)"
              aria-label="Producción (próximamente)"
            >
              Producción<span class="mode__tag" aria-hidden="true">pronto</span>
            </button>
          </nav>
          <div class="navbar__level">
            <span class="navbar__level-label">Nivel</span>
            <span class="navbar__level-value">HSK 1</span>
          </div>
        </div>
      </header>

      <div class="review__body">
        @if (session.errorMessage(); as message) {
          <p class="review__error" role="alert">{{ message }}</p>
        }

        @if (session.isLoading()) {
          <p class="review__hint">Cargando tarjetas…</p>
        } @else if (session.current(); as card) {
          <section class="session" aria-label="Sesión de repaso">
            <div class="session__top">
              <div
                class="progress"
                role="progressbar"
                aria-label="Progreso de la sesión"
                aria-valuemin="0"
                [attr.aria-valuemax]="session.total()"
                [attr.aria-valuenow]="position()"
                [attr.aria-valuetext]="position() + ' de ' + session.total()"
              >
                <span [style.transform]="'scaleX(' + progress() + ')'"></span>
              </div>
              <p class="session__count">Quedan {{ session.remaining() }}</p>
            </div>

            <div class="stage">
              <article class="card" [class.card--frontable]="!session.isRevealed()" (click)="reveal()">
                <button
                  type="button"
                  class="card__front"
                  data-testid="front"
                  [attr.aria-label]="session.isRevealed() ? null : 'Mostrar respuesta'"
                  [disabled]="session.isRevealed()"
                  (click)="reveal()"
                >
                  <span class="card__hanzi">{{ card.word.hanzi }}</span>
                </button>

                @if (session.isRevealed()) {
                  <section class="card__back" aria-live="polite">
                    <p class="card__pinyin" data-testid="pinyin">{{ card.word.pinyinToned }}</p>
                    @if (gloss(); as g) {
                      <p class="card__gloss-main" data-testid="gloss">{{ g.main }}</p>
                      @if (g.secondary.length) {
                        <p class="card__gloss-alt" data-testid="gloss-alt">{{ g.secondary.join(' · ') }}</p>
                      }
                    }
                    @if (card.word.audioUrl; as audioUrl) {
                      <button
                        type="button"
                        class="card__audio"
                        data-testid="audio"
                        (click)="playAudio(audioUrl)"
                      >
                        Escuchar
                      </button>
                    }
                  </section>

                  <nav class="ratings" aria-label="Calificar la tarjeta">
                    @for (option of ratingOptions; track option.rating) {
                      <button
                        type="button"
                        class="ratings__btn"
                        [attr.data-rating]="option.rating"
                        [disabled]="session.isSubmitting()"
                        (click)="rate(option.rating)"
                      >
                        {{ option.label }}
                      </button>
                    }
                  </nav>
                } @else {
                  <p class="review__hint">
                    <span class="hint-touch">Toca el carácter para ver la respuesta</span>
                    <span class="hint-click">Haz clic en el carácter para ver la respuesta</span>
                  </p>
                }
              </article>

              @if (session.isRevealed()) {
                @if (gloss(); as g) {
                  <details class="dictionary" data-testid="dictionary">
                    <summary>Diccionario · todas las acepciones ({{ g.all.length }})</summary>
                    <ol class="dictionary__senses">
                      @for (sense of g.all; track $index) {
                        <li>{{ sense }}</li>
                      }
                    </ol>
                    @if (g.classifiers.length) {
                      <p class="dictionary__classifier">Clasificador: {{ g.classifiers.join(' · ') }}</p>
                    }
                  </details>
                }
              }
            </div>
          </section>
        } @else {
          <div class="empty">
            <p class="review__empty">No hay tarjetas para repasar ahora.</p>
            <button type="button" class="review__reload" (click)="reload()">Volver a cargar</button>
          </div>
        }
      </div>
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
      min-height: 100dvh;
      background:
        radial-gradient(48rem 26rem at 50% -12%, #fffaf1, transparent 70%),
        var(--bg);
      color: var(--ink);
    }
    .review {
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
    }
    .navbar {
      position: sticky;
      top: 0;
      z-index: 10;
      border-bottom: 1px solid rgb(214 200 176 / 55%);
      background: rgb(244 239 229 / 86%);
      backdrop-filter: blur(10px);
    }
    .navbar__inner {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: center;
      gap: 0.5rem;
      width: 100%;
      max-width: 72rem;
      margin: 0 auto;
      padding: calc(0.85rem + env(safe-area-inset-top)) 1.25rem 0.85rem;
    }
    .navbar__brand {
      justify-self: start;
      font-size: 1.02rem;
      font-weight: 700;
      letter-spacing: -0.015em;
      white-space: nowrap;
    }
    .navbar__brand span {
      color: var(--accent);
    }
    .navbar__modes {
      justify-self: center;
      display: flex;
      align-items: center;
      gap: 0.15rem;
      padding: 0.18rem;
      border: 1px solid var(--line);
      border-radius: 99rem;
      background: var(--surface-2);
    }
    .mode {
      padding: 0.34rem 0.64rem;
      border-radius: 99rem;
      color: var(--ink-2);
      font-size: 0.78rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .mode--active {
      background: var(--surface);
      color: var(--accent);
      box-shadow: 0 1px 4px rgb(60 45 25 / 12%);
    }
    .mode:disabled {
      color: var(--ink-3);
      opacity: 0.72;
    }
    .mode__tag {
      margin-left: 0.3rem;
      font-size: 0.6rem;
      font-weight: 650;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    .navbar__level {
      justify-self: end;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      line-height: 1.05;
      white-space: nowrap;
    }
    .navbar__level-label {
      font-size: 0.58rem;
      font-weight: 650;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    .navbar__level-value {
      font-size: 0.92rem;
      font-weight: 700;
    }
    .review__body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 1.1rem;
      width: 100%;
      max-width: 34rem;
      margin: 0 auto;
      padding: 1.25rem 1.25rem calc(2rem + env(safe-area-inset-bottom));
    }
    .session {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-block: auto;
    }
    .session .stage {
      margin-block: 0;
    }
    .session__top {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .session__count {
      margin: 0;
      font-size: 0.86rem;
      font-weight: 500;
      color: var(--ink-2);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .progress {
      flex: 1;
      height: 0.4rem;
      border-radius: 99rem;
      background: #d6c7ad;
      overflow: hidden;
    }
    .progress span {
      display: block;
      height: 100%;
      background: var(--accent);
      transform-origin: left center;
      transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .review__error {
      margin: 0;
      padding: 0.65rem 0.85rem;
      border: 1px solid #e3aaa4;
      border-radius: var(--radius);
      background: #fde8e6;
      font-size: 0.92rem;
    }
    .card,
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      border: 1px solid var(--line-2);
      border-radius: 1.35rem;
      background: var(--surface);
      box-shadow: var(--shadow);
    }
    .card {
      gap: 1.15rem;
      padding: 2.25rem 1.5rem 1.5rem;
    }
    .card--frontable {
      cursor: pointer;
    }
    .card__front {
      padding: 0.35rem 1rem;
      border-radius: 1rem;
      transition: transform 120ms ease-out;
    }
    .card__front:active:not(:disabled) {
      transform: scale(0.96);
    }
    .card__front:disabled {
      color: var(--ink-3);
    }
    .card__hanzi {
      font-family: 'Noto Serif SC', 'Noto Serif CJK SC', 'Songti SC', 'STSong', 'SimSun', serif;
      font-size: clamp(4.25rem, 20vw, 6.25rem);
      line-height: 1.15;
    }
    .card__back {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.45rem;
      width: 100%;
      animation: reveal 200ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .card__pinyin {
      margin: 0;
      font-size: 1.45rem;
      font-weight: 500;
      color: var(--accent);
    }
    .card__gloss-main {
      margin: 0;
      font-size: 1.22rem;
      font-weight: 650;
      line-height: 1.35;
      text-align: center;
    }
    .card__gloss-alt {
      margin: 0;
      font-size: 0.95rem;
      line-height: 1.45;
      color: var(--ink-2);
      text-align: center;
    }
    .card__audio {
      margin-top: 0.15rem;
      padding: 0.35rem 0.95rem;
      border: 1px solid var(--line-2);
      border-radius: 99rem;
      background: var(--surface-2);
      font-size: 0.87rem;
      font-weight: 500;
    }
    .dictionary {
      font-size: 0.88rem;
      color: var(--ink-2);
      animation: reveal 220ms cubic-bezier(0.22, 1, 0.36, 1) 90ms both;
    }
    .dictionary summary {
      list-style: none;
      cursor: pointer;
      color: var(--accent);
      font-size: 0.86rem;
      font-weight: 500;
      text-align: center;
    }
    .dictionary summary::-webkit-details-marker {
      display: none;
    }
    .dictionary__senses {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      margin: 0.55rem 0 0;
      padding-left: 1.25rem;
      line-height: 1.45;
    }
    .dictionary__senses li::marker {
      color: var(--ink-3);
    }
    .dictionary__classifier {
      margin: 0.4rem 0 0;
      font-size: 0.8rem;
      color: var(--ink-2);
      text-align: center;
    }
    .ratings {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.55rem;
      width: 100%;
      animation: reveal 220ms cubic-bezier(0.22, 1, 0.36, 1) 50ms both;
    }
    .ratings__btn {
      padding: 0.7rem 0.5rem;
      border: 1px solid var(--line-2);
      border-radius: var(--radius);
      background: var(--surface-2);
      font-size: 1rem;
      font-weight: 600;
      transition:
        transform 120ms ease-out,
        box-shadow 120ms ease-out;
    }
    .ratings__btn:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 5px 14px -8px rgb(60 45 25 / 45%);
    }
    .ratings__btn:active:not(:disabled) {
      transform: none;
      box-shadow: none;
    }
    .ratings__btn:disabled {
      opacity: 0.65;
    }
    .ratings__btn[data-rating='1'] {
      border-color: #dfb0a9;
      background: #fbedeb;
      color: #7d3b33;
    }
    .ratings__btn[data-rating='2'] {
      border-color: #dfc79d;
      background: #fbf3e3;
      color: #7a5a24;
    }
    .ratings__btn[data-rating='3'] {
      border-color: #b9cfb2;
      background: #eef5eb;
      color: #3f603f;
    }
    .ratings__btn[data-rating='4'] {
      border-color: #a6cdc0;
      background: #e8f4ef;
      color: #2f6152;
    }
    .review__hint,
    .review__empty {
      margin: 0;
      color: var(--ink-2);
      text-align: center;
    }
    .review__hint {
      font-size: 0.9rem;
    }
    .hint-click {
      display: none;
    }
    .empty {
      gap: 1rem;
      padding: 2rem 1.5rem;
      margin-block: auto;
    }
    .review__reload {
      padding: 0.55rem 1.1rem;
      border: 1px solid var(--line-2);
      border-radius: 99rem;
      background: var(--surface-2);
      font-size: 0.9rem;
      font-weight: 500;
    }
    .card__audio:hover,
    .review__reload:hover {
      background: var(--bg-accent);
    }
    .review__body > .review__hint {
      margin-block: auto;
    }
    @media (min-width: 48rem) {
      :host {
        background:
          radial-gradient(60rem 32rem at 50% -12%, #fffaf1, transparent 70%),
          radial-gradient(36rem 28rem at 50% 110%, rgb(240 228 211 / 55%), transparent 70%),
          var(--bg);
      }
      .navbar__inner {
        gap: 1rem;
        padding: 1rem clamp(1.5rem, 4vw, 3rem);
      }
      .navbar__brand {
        font-size: 1.16rem;
      }
      .navbar__modes {
        gap: 0.2rem;
        padding: 0.22rem;
      }
      .mode {
        padding: 0.45rem 0.9rem;
        font-size: 0.88rem;
      }
      .mode__tag {
        font-size: 0.62rem;
      }
      .navbar__level-label {
        font-size: 0.62rem;
      }
      .navbar__level-value {
        font-size: 1.04rem;
      }
      .review__body {
        max-width: 44rem;
        gap: 1.25rem;
        padding: 2rem 2rem 3rem;
      }
      .session {
        gap: 1.15rem;
      }
      .session__top {
        gap: 1rem;
      }
      .session__count {
        font-size: 0.96rem;
      }
      .progress {
        height: 0.5rem;
      }
      .card {
        min-height: 24rem;
        justify-content: center;
        gap: 1.4rem;
        padding: 3.25rem 2.5rem 2.5rem;
      }
      .card__hanzi {
        font-size: clamp(5.5rem, 9vw, 8rem);
      }
      .card__pinyin {
        font-size: 1.85rem;
      }
      .card__gloss-main {
        font-size: 1.48rem;
      }
      .card__gloss-alt {
        font-size: 1.05rem;
      }
      .card__audio {
        margin-top: 0.3rem;
        padding: 0.45rem 1.15rem;
        font-size: 0.95rem;
      }
      .ratings {
        grid-template-columns: repeat(4, 1fr);
        gap: 0.75rem;
      }
      .ratings__btn {
        padding: 0.9rem 0.6rem;
        font-size: 1rem;
      }
      .dictionary {
        font-size: 0.98rem;
      }
      .review__hint {
        font-size: 0.98rem;
      }
      .review__error {
        padding: 0.8rem 1rem;
        font-size: 1rem;
      }
      .empty {
        padding: 3rem 2.5rem;
      }
      .hint-touch {
        display: none;
      }
      .hint-click {
        display: inline;
      }
    }
    @media (max-width: 30rem) {
      .mode__tag {
        display: none;
      }
    }
    @media (max-width: 26.5rem) {
      .navbar__inner {
        gap: 0.35rem;
      }
      .navbar__brand {
        font-size: 0.92rem;
        letter-spacing: -0.02em;
      }
      .mode {
        padding: 0.32rem 0.48rem;
        font-size: 0.72rem;
      }
      .navbar__level-label {
        font-size: 0.55rem;
      }
      .navbar__level-value {
        font-size: 0.86rem;
      }
    }
    @media (max-width: 23rem) {
      .review__body {
        padding-inline: 0.65rem;
      }
      .navbar__inner {
        gap: 0.3rem;
        padding-inline: 0.65rem;
      }
      .navbar__brand {
        font-size: 0.88rem;
      }
      .mode {
        padding-inline: 0.42rem;
        font-size: 0.7rem;
      }
      .navbar__level-value {
        font-size: 0.82rem;
      }
    }
    @media (max-width: 21rem) {
      .navbar__inner {
        gap: 0.22rem;
      }
      .navbar__brand {
        font-size: 0.82rem;
      }
      .mode {
        padding-inline: 0.34rem;
        font-size: 0.66rem;
      }
      .navbar__level-label {
        display: none;
      }
    }
    @media (max-width: 18rem) {
      .navbar__inner {
        gap: 0.16rem;
      }
      .navbar__brand {
        font-size: 0.76rem;
      }
      .mode {
        padding-inline: 0.28rem;
        font-size: 0.62rem;
      }
      .navbar__level-value {
        font-size: 0.78rem;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .navbar {
        backdrop-filter: none;
        background: var(--bg);
      }
    }
  `,
})
export class ReviewPage implements OnInit {
  protected readonly session = inject(ReviewSession);
  protected readonly gloss = computed(() => splitGloss(this.session.current()?.word.glossEn));
  protected readonly position = computed(() => {
    const total = this.session.total();
    return Math.min(total - this.session.remaining() + 1, total);
  });
  protected readonly progress = computed(() => {
    const total = this.session.total();
    return total === 0 ? 0 : this.position() / total;
  });

  protected readonly ratingOptions: readonly RatingOption[] = [
    { rating: 1, label: 'Otra vez' },
    { rating: 2, label: 'Difícil' },
    { rating: 3, label: 'Bien' },
    { rating: 4, label: 'Fácil' },
  ];

  ngOnInit(): void {
    if (!this.session.current() && !this.session.isLoading()) {
      void this.session.load();
    }
  }

  protected reveal(): void {
    this.session.reveal();
  }

  protected rate(rating: Rating): void {
    void this.session.rate(rating);
  }

  protected reload(): void {
    void this.session.load();
  }

  protected playAudio(url: string): void {
    const audio = new Audio(url);
    audio
      .play()
      .then(() => this.session.markAudioPlayed())
      .catch(() => undefined);
  }
}
