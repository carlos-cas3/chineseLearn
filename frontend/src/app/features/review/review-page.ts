import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { Rating } from '../../core/domain/models';
import { ReviewSession } from '../../application/review-session';

interface RatingOption {
  readonly rating: Rating;
  readonly label: string;
}

@Component({
  selector: 'app-review-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="review">
      <header class="review__bar">
        <h1>Repaso · HSK 1</h1>
        @if (session.current()) {
          <span class="review__count">Quedan {{ session.remaining() }}</span>
        }
      </header>

      @if (session.errorMessage(); as message) {
        <p class="review__error" role="alert">{{ message }}</p>
      }

      @if (session.isLoading()) {
        <p class="review__hint">Cargando tarjetas…</p>
      } @else if (session.current(); as card) {
        <article class="card">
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
              @if (card.word.glossEn) {
                <p class="card__gloss" data-testid="gloss">{{ card.word.glossEn }}</p>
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
            <p class="review__hint">Toca el carácter para ver la respuesta</p>
          }
        </article>
      } @else {
        <p class="review__empty">No hay tarjetas para repasar ahora.</p>
        <button type="button" class="review__reload" (click)="reload()">Volver a cargar</button>
      }
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
      background: #f5f1e8;
      color: #22201c;
      font-family: system-ui, 'Segoe UI', sans-serif;
    }
    .review {
      max-width: 32rem;
      margin: 0 auto;
      padding: 2rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .review__bar {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
    .review__bar h1 {
      font-size: 1.1rem;
      margin: 0;
    }
    .review__count {
      font-size: 0.9rem;
      color: #6b6257;
    }
    .review__error {
      background: #fde8e6;
      border: 1px solid #e3aaa4;
      padding: 0.6rem 0.75rem;
      border-radius: 0.5rem;
      margin: 0;
    }
    .card {
      background: #fffdf8;
      border: 1px solid #e2d9c8;
      border-radius: 1rem;
      padding: 2rem 1.5rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.25rem;
    }
    .card__front {
      background: none;
      border: none;
      padding: 0.5rem 1rem;
      border-radius: 0.75rem;
      cursor: pointer;
    }
    .card__front:disabled {
      cursor: default;
    }
    .card__hanzi {
      font-size: 5.5rem;
      line-height: 1.1;
      font-family: 'Noto Serif SC', 'Songti SC', 'SimSun', serif;
    }
    .card__back {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      width: 100%;
    }
    .card__pinyin {
      font-size: 1.4rem;
      color: #7a4b2a;
      margin: 0;
    }
    .card__gloss {
      font-size: 1.05rem;
      margin: 0;
      text-align: center;
      line-height: 1.45;
    }
    .card__audio {
      background: #efe7d8;
      border: 1px solid #d5c7ad;
      border-radius: 0.5rem;
      padding: 0.35rem 0.9rem;
      cursor: pointer;
    }
    .ratings {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.5rem;
      width: 100%;
    }
    .ratings__btn {
      padding: 0.65rem 0.5rem;
      border-radius: 0.5rem;
      border: 1px solid #d5c7ad;
      background: #f8f2e4;
      cursor: pointer;
      font-size: 0.95rem;
    }
    .ratings__btn[data-rating='1'] {
      border-color: #d99a94;
      background: #fbebe9;
    }
    .ratings__btn[data-rating='4'] {
      border-color: #9cb995;
      background: #edf5eb;
    }
    .review__hint,
    .review__empty {
      color: #6b6257;
      text-align: center;
      margin: 0;
    }
    .review__reload {
      align-self: center;
      padding: 0.5rem 1rem;
      border-radius: 0.5rem;
      border: 1px solid #d5c7ad;
      background: #f8f2e4;
      cursor: pointer;
    }
  `,
})
export class ReviewPage implements OnInit {
  protected readonly session = inject(ReviewSession);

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
