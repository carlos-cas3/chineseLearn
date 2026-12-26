import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Rating } from '../../core/domain/models';
import { ReviewSession } from '../../application/review-session';
import { CardAction, CardActions } from './card-actions';
import { SessionDrawer } from './session-drawer';

interface RatingOption {
  readonly rating: Rating;
  readonly label: string;
}

type AudioSpeed = 'normal' | 'slow';

const AUDIO_RATE: Record<AudioSpeed, number> = { normal: 1, slow: 0.7 };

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
  imports: [SessionDrawer, CardActions],
  host: { '(document:keydown)': 'onKeydown($event)' },
  template: `
    <a class="skip-link" href="#repaso">Saltar al repaso</a>

    <header class="navbar">
      <div class="navbar__inner">
        <p class="navbar__brand">chinese<span>Learn</span></p>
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
        <dl class="navbar__level">
          <dt class="navbar__level-label">Nivel</dt>
          <dd class="navbar__level-value">HSK 1</dd>
        </dl>
      </div>
    </header>

    <main class="review" id="repaso">
      <div class="review__body" [class.review__body--split]="dictionaryOpen()">
        <h1 class="sr-only">Repaso de vocabulario HSK 1</h1>

        @if (session.errorMessage(); as message) {
          <p class="review__error" role="alert">{{ message }}</p>
        }

        @if (dictionaryOpen()) {
          <div
            class="dictionary-scrim"
            data-testid="dictionary-scrim"
            aria-hidden="true"
            (click)="closeDictionary()"
          ></div>
        }

        @if (session.isLoading()) {
          <p class="review__hint" role="status">Cargando tarjetas…</p>
        } @else if (session.current(); as card) {
          <section class="session" aria-label="Sesión de repaso">
            <div class="stage" [class.stage--split]="dictionaryOpen()">
              <article
                class="card"
                [attr.aria-label]="'Tarjeta: ' + card.word.hanzi"
                [class.card--frontable]="!session.isRevealed()"
                (click)="reveal()"
              >
                <button
                  type="button"
                  class="card__front"
                  data-testid="front"
                  [class.card__front--wide]="card.word.hanzi.length > 2"
                  [attr.aria-label]="session.isRevealed() ? null : 'Mostrar respuesta'"
                  [disabled]="session.isRevealed()"
                  (click)="reveal()"
                >
                  <span class="card__hanzi" lang="zh-Hans">{{ card.word.hanzi }}</span>
                </button>

                <div class="card__body">
                  <div
                    class="card__reveal"
                    [attr.aria-hidden]="session.isRevealed() ? null : 'true'"
                    [attr.inert]="session.isRevealed() ? null : ''"
                  >
                    <section class="card__back" aria-label="Respuesta" aria-live="polite">
                      <p class="card__pinyin" data-testid="pinyin" lang="zh-Latn-pinyin">{{ card.word.pinyinToned }}</p>
                      @if (gloss(); as g) {
                        <p class="card__gloss-main" data-testid="gloss" lang="en">{{ g.main }}</p>
                        @if (g.secondary.length) {
                          <p class="card__gloss-alt" data-testid="gloss-alt" lang="en">{{ g.secondary.join(' · ') }}</p>
                        }
                      }
                      <div class="card__audio-group" role="group" aria-label="Escuchar pronunciación">
                        <button
                          type="button"
                          class="card__audio"
                          data-testid="audio"
                          [class.card__audio--playing]="playingSpeed() === 'normal'"
                          [disabled]="!card.word.audioUrl"
                          [attr.aria-label]="
                            card.word.audioUrl
                              ? 'Escuchar pronunciación'
                              : 'Escuchar pronunciación (audio no disponible)'
                          "
                          [attr.title]="
                            card.word.audioUrl
                              ? 'Escuchar pronunciación (púlsalo de nuevo para repetir)'
                              : 'Audio no disponible'
                          "
                          (click)="playAudio(card.word.audioUrl, 'normal')"
                        >
                          <svg class="card__audio-icon" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              class="card__audio-body"
                              d="M4 9.4h3.1L11.5 6v12l-4.4-3.4H4a1.1 1.1 0 0 1-1.1-1.1v-3a1.1 1.1 0 0 1 1.1-1.1Z"
                            />
                            <path
                              class="card__audio-wave"
                              d="M14.8 9.3a3.8 3.8 0 0 1 0 5.4M17.4 6.8a7.4 7.4 0 0 1 0 10.4"
                            />
                          </svg>
                          <span class="card__audio-label">Escuchar</span>
                        </button>
                        <button
                          type="button"
                          class="card__audio card__audio--slow"
                          data-testid="audio-slow"
                          [class.card__audio--playing]="playingSpeed() === 'slow'"
                          [disabled]="!card.word.audioUrl"
                          [attr.aria-label]="
                            card.word.audioUrl
                              ? 'Escuchar más lento (0.7×)'
                              : 'Escuchar más lento (audio no disponible)'
                          "
                          [attr.title]="
                            card.word.audioUrl
                              ? 'Escuchar lento a 0.7× (púlsalo de nuevo para repetir)'
                              : 'Audio no disponible'
                          "
                          (click)="playAudio(card.word.audioUrl, 'slow')"
                        >
                          <svg class="card__audio-icon" viewBox="0 0 24 24" aria-hidden="true">
                            <path class="card__audio-wave" d="M2.8 17.5h15.4a2.8 2.8 0 0 0 2.8-2.8c0-1.4-1.1-2.6-2.5-2.6" />
                            <path class="card__audio-wave" d="M17.4 12.1a5.3 5.3 0 1 0-10.1 2.1" />
                            <path class="card__audio-wave" d="M13.3 12.1a2.4 2.4 0 1 1-2.4-2.4 3.7 3.7 0 1 0 3.7 3.7" />
                            <path class="card__audio-wave" d="M18.5 12.3c-.2-1.9.5-3.2 1.5-4.1M20 8.2v2.1M18.8 9.1l1.2-.9" />
                          </svg>
                          <span class="card__audio-label">Lento</span>
                        </button>
                      </div>
                    </section>

                    <div class="ratings" role="group" aria-label="Calificar la tarjeta">
                      @for (option of ratingOptions; track option.rating) {
                        <button
                          type="button"
                          class="ratings__btn"
                          [attr.data-rating]="option.rating"
                          [attr.aria-keyshortcuts]="option.rating"
                          [disabled]="session.isSubmitting()"
                          (click)="rate(option.rating)"
                        >
                          {{ option.label }}
                        </button>
                      }
                    </div>
                  </div>

                  @if (!session.isRevealed()) {
                    <button
                      type="button"
                      class="review__reload card__show"
                      data-testid="show-answer"
                      aria-keyshortcuts="Space"
                      (click)="reveal()"
                    >
                      Mostrar respuesta
                      <kbd class="card__key" aria-hidden="true">Espacio</kbd>
                    </button>
                  }
                </div>
              </article>

              <div
                class="stage__dictionary"
                data-testid="dictionary-panel"
                [attr.inert]="dictionaryOpen() ? null : ''"
                [attr.aria-hidden]="dictionaryOpen() ? null : 'true'"
              >
                @if (gloss(); as g) {
                  <aside class="dictionary-card" data-testid="dictionary" aria-label="Diccionario">
                    <span class="dictionary-card__grabber" aria-hidden="true"></span>
                    <header class="dictionary-card__head">
                      <div class="dictionary-card__ident">
                        <p class="dictionary-card__eyebrow">Diccionario</p>
                        <p class="dictionary-card__count">
                          {{ g.all.length }} {{ g.all.length === 1 ? 'acepción' : 'acepciones' }}
                        </p>
                      </div>
                      <button
                        type="button"
                        class="dictionary-card__close"
                        data-testid="dictionary-close"
                        aria-label="Cerrar diccionario"
                        title="Cerrar diccionario"
                        (click)="closeDictionary()"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </header>
                    <ol class="dictionary-card__senses" lang="en">
                      @for (sense of g.all; track $index) {
                        <li>{{ sense }}</li>
                      }
                    </ol>
                    @if (g.classifiers.length) {
                      <p class="dictionary-card__classifier">Clasificador: {{ g.classifiers.join(' · ') }}</p>
                    }
                  </aside>
                }
              </div>


              <app-card-actions
                class="stage__actions"
                [actions]="cardActions()"
                [cardId]="card.cardId"
                (actionSelected)="onCardAction($event)"
              />
            </div>
          </section>
        } @else {
          <section class="empty" aria-label="Sesión vacía">
            <p class="review__empty">No hay tarjetas para repasar ahora.</p>
            <button type="button" class="review__reload" (click)="reload()">Volver a cargar</button>
          </section>
        }
      </div>

      @if (session.current()) {
        <app-session-drawer
          [position]="position()"
          [total]="session.total()"
          [remaining]="session.remaining()"
        />
      }
    </main>
  `,
  styles: `
    :host {
      --hanzi-size: clamp(4.25rem, 20vw, 6.25rem);
      --card-min: calc(var(--hanzi-size) * 1.15 + 20.9rem);
      --card-gap: 1.15rem;
      --card-pad-top: 2.25rem;
      --front-h: calc(var(--hanzi-size) * 1.15 + 0.7rem);
      --hz-scale: 1.35;
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      min-height: 100dvh;
      background:
        radial-gradient(48rem 26rem at 50% -12%, #ffffff, transparent 70%),
        var(--bg);
      color: var(--ink);
    }
    .review {
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .navbar {
      position: sticky;
      top: 0;
      z-index: 10;
      border-bottom: 1px solid #25406e;
      background: #345995;
      color: #ffffff;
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
      margin: 0;
      font-size: 1.02rem;
      font-weight: 700;
      letter-spacing: -0.015em;
      white-space: nowrap;
    }
    .navbar__brand span {
      color: #ffd966;
    }
    .navbar__modes {
      justify-self: center;
      display: flex;
      align-items: center;
      gap: 0.15rem;
      padding: 0.18rem;
      border: 1px solid rgb(255 255 255 / 28%);
      border-radius: 99rem;
      background: rgb(0 0 0 / 22%);
    }
    .mode {
      padding: 0.34rem 0.64rem;
      border-radius: 99rem;
      color: rgb(255 255 255 / 90%);
      font-size: 0.78rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .mode--active {
      background: var(--surface);
      color: var(--accent-ink);
      box-shadow: 0 1px 4px rgb(10 20 40 / 25%);
    }
    .mode:disabled {
      color: rgb(255 255 255 / 85%);
    }
    .navbar button:focus-visible {
      outline-color: #ffffff;
    }
    .mode__tag {
      margin-left: 0.3rem;
      font-size: 0.6rem;
      font-weight: 650;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: rgb(255 255 255 / 82%);
    }
    .navbar__level {
      justify-self: end;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      margin: 0;
      line-height: 1.05;
      white-space: nowrap;
    }
    .navbar__level-label {
      font-size: 0.58rem;
      font-weight: 650;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgb(255 255 255 / 80%);
    }
    .navbar__level-value {
      margin: 0;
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
      padding: 1.25rem 1.25rem calc(5.25rem + env(safe-area-inset-bottom));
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
    .review__error {
      margin: 0;
      padding: 0.65rem 0.85rem;
      border: 1px solid #ee8b82;
      border-radius: var(--radius);
      background: #fdd8d4;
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
      position: relative;
      gap: var(--card-gap);
      min-height: var(--card-min);
      padding: calc(var(--card-pad-top) + var(--front-h) + var(--card-gap)) 1.5rem 1.5rem;
    }
    .card--frontable {
      cursor: pointer;
    }
    .card--frontable .card__front {
      top: 50%;
      transform: translate(-50%, -50%) scale(var(--hz-scale));
    }
    .card__front--wide {
      --hz-scale: 1.2;
    }
    .card:not(.card--frontable) .card__front {
      animation: place 360ms cubic-bezier(0.4, 0, 0.2, 1);
    }
    .card__body {
      display: grid;
      width: 100%;
    }
    .card__body > * {
      grid-area: 1 / 1;
    }
    .card__reveal {
      display: flex;
      flex-direction: column;
      gap: var(--card-gap);
      width: 100%;
    }
    .card__reveal[aria-hidden='true'] {
      visibility: hidden;
    }
    .card__reveal:not([aria-hidden]) .card__back {
      animation: reveal 200ms cubic-bezier(0.22, 1, 0.36, 1) 180ms both;
    }
    .card__reveal:not([aria-hidden]) .ratings {
      animation: reveal 220ms cubic-bezier(0.22, 1, 0.36, 1) 220ms both;
    }
    .dictionary-slot,
    .stage__dictionary {
      min-width: 0;
    }
    .stage:not(.stage--split) > .stage__dictionary {
      display: none;
    }
    .card__front:disabled {
      color: var(--ink-3);
    }
    .card__hanzi {
      font-family: 'Noto Serif SC', 'Noto Serif CJK SC', 'Songti SC', 'STSong', 'SimSun', serif;
      font-size: var(--hanzi-size);
      line-height: 1.15;
    }
    .card__back {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.45rem;
      width: 100%;
    }
    .card__pinyin {
      margin: 0;
      font-size: 1.45rem;
      font-weight: 500;
      color: var(--accent-ink);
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
    .ratings {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.55rem;
      width: 100%;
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
      box-shadow: 0 5px 14px -8px rgb(45 20 30 / 45%);
    }
    .ratings__btn:active:not(:disabled) {
      transform: none;
      box-shadow: none;
    }
    .ratings__btn:disabled {
      opacity: 0.65;
    }
    .ratings__btn[data-rating='1'] {
      border-color: #e87070;
      background: #ffd9d9;
      color: #8f1414;
    }
    .ratings__btn[data-rating='2'] {
      border-color: #d9a520;
      background: #ffe9a8;
      color: #6d4c00;
    }
    .ratings__btn[data-rating='3'] {
      border-color: #5db375;
      background: #c9f0d4;
      color: #175a32;
    }
    .ratings__btn[data-rating='4'] {
      border-color: #5d9fd0;
      background: #cfe7fb;
      color: #144a6e;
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
    .review__reload:hover {
      background: var(--bg-accent);
    }
    .review__body > .review__hint {
      margin-block: auto;
    }
    @media (min-width: 48rem) {
      :host {
        --hanzi-size: clamp(5.5rem, 9vw, 8rem);
        --card-min: calc(var(--hanzi-size) * 1.15 + 21.25rem);
        --card-gap: 1.4rem;
        --card-pad-top: 3.25rem;
        background:
          radial-gradient(60rem 32rem at 50% -12%, #ffffff, transparent 70%),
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
      .card {
        padding: calc(var(--card-pad-top) + var(--front-h) + var(--card-gap)) 2.5rem 2.5rem;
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
      .ratings {
        grid-template-columns: repeat(4, 1fr);
        gap: 0.75rem;
      }
      .ratings__btn {
        padding: 0.9rem 0.6rem;
        font-size: 1rem;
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
    }
    @media (min-width: 64rem) {
      .review__body {
        transition: max-width 280ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .review__body--split {
        max-width: 67rem;
      }
      .stage {
        grid-template-columns: minmax(0, 1fr) 0rem auto;
        column-gap: 0;
        transition: grid-template-columns 280ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .stage--split {
        grid-template-columns: minmax(0, 1fr) 23rem auto;
      }
      .stage > .stage__dictionary,
      .stage:not(.stage--split) > .stage__dictionary {
        grid-column: 2;
        grid-row: 1;
        display: block;
        align-self: stretch;
        overflow: hidden;
      }
      .stage--split > .stage__dictionary {
        padding-left: 1rem;
      }
      .stage > .card {
        grid-column: 1;
        grid-row: 1;
      }
      .stage > .stage__actions {
        grid-column: 3;
        grid-row: 1;
        margin-left: 1rem;
      }
      .stage__dictionary > .dictionary-card {
        width: 22rem;
        animation: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .stage,
      .review__body {
        transition: none;
      }
      .dictionary-card {
        animation: none;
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
  `,
})
export class ReviewPage implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private playingAudio: HTMLAudioElement | null = null;
  protected readonly session = inject(ReviewSession);
  protected readonly playingSpeed = signal<AudioSpeed | null>(null);
  protected readonly dictionaryOpen = signal(false);
  protected readonly gloss = computed(() => splitGloss(this.session.current()?.word.glossEn));
  protected readonly position = computed(() => {
    const total = this.session.total();
    return Math.min(total - this.session.remaining() + 1, total);
  });

  protected readonly ratingOptions: readonly RatingOption[] = [
    { rating: 1, label: 'Otra vez' },
    { rating: 2, label: 'Difícil' },
    { rating: 3, label: 'Bien' },
    { rating: 4, label: 'Fácil' },
  ];

  /** La acción del libro abre el diccionario; marcar, editar y eliminar son de muestra. */
  protected readonly cardActions = computed<readonly CardAction[]>(() => {
    const actions: CardAction[] = [];
    if (this.session.isRevealed()) {
      actions.push({
        id: 'dictionary',
        label: 'Diccionario',
        icon: 'book',
        toggle: true,
        active: this.dictionaryOpen(),
        disabled: !this.gloss(),
      });
    }
    actions.push(
      { id: 'mark', label: 'Marcar', icon: 'flag' },
      { id: 'edit', label: 'Editar', icon: 'edit' },
      { id: 'delete', label: 'Eliminar', icon: 'delete' },
    );
    return actions;
  });

  constructor() {
    effect(() => {
      // Cada tarjeta (y la sesión vacía) vuelven al estado de una columna.
      void this.session.current();
      if (!this.session.isRevealed()) {
        this.dictionaryOpen.set(false);
      }
    });
  }

  ngOnInit(): void {
    if (!this.session.current() && !this.session.isLoading()) {
      void this.session.load();
    }
  }

  protected reveal(): void {
    this.session.reveal();
  }

  protected onCardAction(action: CardAction): void {
    if (action.id !== 'dictionary' || !this.gloss()) {
      return;
    }
    this.dictionaryOpen.update((open) => !open);
  }

  protected closeDictionary(): void {
    this.dictionaryOpen.set(false);
    this.host.nativeElement.querySelector<HTMLButtonElement>('.actions__trigger')?.focus();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const host = this.host.nativeElement;
    if (host.querySelector('.drawer') || !this.session.current() || this.session.isLoading()) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    const interactive = target?.closest('button, a, input, select, textarea, summary') ?? null;
    const key = event.key;
    if (key === 'Escape') {
      this.dictionaryOpen.set(false);
      return;
    }
    if (!this.session.isRevealed()) {
      if ((key === ' ' || key === 'Enter') && !interactive) {
        event.preventDefault();
        this.reveal();
      }
      return;
    }
    if (this.session.isSubmitting()) {
      return;
    }
    if (key >= '1' && key <= '4') {
      event.preventDefault();
      this.rate(Number(key) as Rating);
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (interactive && !target?.closest('.ratings')) {
        return;
      }
      event.preventDefault();
      this.moveRatingFocus(key === 'ArrowRight' ? 1 : -1);
    }
  }

  private moveRatingFocus(step: 1 | -1): void {
    const buttons = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.ratings__btn:not(:disabled)'),
    );
    if (!buttons.length) {
      return;
    }
    const active = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      active === -1
        ? step > 0
          ? 0
          : buttons.length - 1
        : (active + step + buttons.length) % buttons.length;
    buttons[next].focus();
  }

  protected rate(rating: Rating): void {
    void this.session.rate(rating);
  }

  protected reload(): void {
    this.dictionaryOpen.set(false);
    void this.session.load();
  }

  protected playAudio(url: string | null, speed: AudioSpeed = 'normal'): void {
    if (!url) {
      return;
    }
    this.playingAudio?.pause();
    const audio = new Audio(url);
    audio.playbackRate = AUDIO_RATE[speed];
    audio.preservesPitch = true;
    this.playingAudio = audio;
    this.playingSpeed.set(speed);
    const release = () => {
      if (this.playingAudio === audio) {
        this.playingAudio = null;
        this.playingSpeed.set(null);
      }
    };
    audio.addEventListener('ended', release);
    audio.addEventListener('error', release);
    void audio
      .play()
      .then(() => this.session.markAudioPlayed())
      .catch(release);
  }
}
