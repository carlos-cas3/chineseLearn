import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  NEW_CARDS_PER_DAY_MAX,
  NEW_CARDS_PER_DAY_MIN,
  NEW_CARDS_PER_DAY_STEP,
  PreferencesStore,
} from '../../application/preferences-store';
import { Topbar } from '../../shared/topbar';

/** Vista propia de «Ajustes y preferencias» (no es un modal). */
@Component({
  selector: 'app-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Topbar],
  template: `
    <app-topbar active="settings" />

    <main class="settings-page">
      <h1 class="sr-only">Ajustes y preferencias</h1>

      <div class="settings-page__cols">
        <section class="settings-page__col" aria-labelledby="settings-adjust-title">
          <h2 class="settings-page__col-title" id="settings-adjust-title">Ajustes</h2>
          <div class="settings-empty" data-testid="settings-adjust-placeholder">
            <p class="settings-empty__head">Próximamente</p>
            <p class="settings-empty__text">Aquí irán los ajustes generales de la aplicación.</p>
          </div>
        </section>

        <section class="settings-page__col" aria-labelledby="settings-prefs-title">
          <h2 class="settings-page__col-title" id="settings-prefs-title">Preferencias</h2>
          <article class="pref-card" data-testid="pref-new-cards">
            <h3 class="pref-card__title" id="pref-new-cards-title">Palabras nuevas al día</h3>
            <div class="pref-card__control" role="group" aria-labelledby="pref-new-cards-title">
              <button
                type="button"
                class="pref-card__step"
                data-testid="pref-dec"
                aria-label="Quitar 5 palabras"
                [disabled]="prefs.newCardsPerDay() <= min"
                (click)="step(-1)"
              >
                −
              </button>
              <output class="pref-card__value" data-testid="pref-value">{{ prefs.newCardsPerDay() }}</output>
              <button
                type="button"
                class="pref-card__step"
                data-testid="pref-inc"
                aria-label="Añadir 5 palabras"
                [disabled]="prefs.newCardsPerDay() >= max"
                (click)="step(1)"
              >
                +
              </button>
              <button
                type="button"
                class="pref-card__toggle"
                data-testid="pref-custom-toggle"
                aria-controls="pref-custom-panel"
                [attr.aria-expanded]="customOpen()"
                [attr.aria-label]="customOpen() ? 'Ocultar número personalizado' : 'Mostrar número personalizado'"
                [attr.title]="customOpen() ? 'Ocultar personalizado' : 'Personalizar'"
                (click)="toggleCustom()"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <path d="M5 7.5l5 5 5-5" />
                </svg>
              </button>
            </div>
            @if (customOpen()) {
              <div class="pref-card__custom" id="pref-custom-panel" data-testid="pref-custom-panel">
                <label class="pref-card__custom-label" for="pref-custom-input">Personalizado</label>
                <input
                  #customInput
                  id="pref-custom-input"
                  class="pref-card__input"
                  data-testid="pref-input"
                  type="text"
                  inputmode="numeric"
                  pattern="[0-9]*"
                  autocomplete="off"
                  maxlength="2"
                  [value]="prefs.newCardsPerDay()"
                  (change)="onCustom($event)"
                  (keydown.enter)="onCustom($event)"
                />
              </div>
            }
          </article>
        </section>
      </div>
    </main>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      min-height: 100dvh;
      background:
        radial-gradient(48rem 26rem at 50% -12%, #ffffff, transparent 70%),
        var(--bg);
      color: var(--ink);
    }
    .settings-page {
      flex: 1;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: 52rem;
      margin: 0 auto;
      padding: 1.5rem 1.25rem calc(3rem + env(safe-area-inset-bottom));
    }
    .settings-page__cols {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1rem;
      align-items: stretch;
    }
    .settings-page__col {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .settings-page__col-title {
      margin: 0 0 0.55rem;
      font-size: 0.68rem;
      font-weight: 650;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--ink-2);
    }
    .settings-empty,
    .pref-card {
      flex: 1;
      padding: 1rem;
      border-radius: var(--radius);
    }
    .settings-empty {
      border: 1px dashed var(--line-2);
      background: var(--surface);
    }
    .settings-empty__head {
      margin: 0 0 0.3rem;
      font-size: 0.95rem;
      font-weight: 650;
    }
    .settings-empty__text {
      margin: 0;
      font-size: 0.86rem;
      line-height: 1.45;
      text-wrap: pretty;
      color: var(--ink-2);
    }
    .pref-card {
      border: 1px solid var(--line-2);
      background: var(--surface);
      box-shadow: 0 1px 2px rgb(45 20 30 / 7%);
    }
    .pref-card__title {
      margin: 0 0 0.25rem;
      font-size: 1rem;
    }
    .pref-card__control {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-top: 0.8rem;
    }
    .pref-card__value {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 3.6rem;
      height: 2.75rem;
      padding: 0 0.4rem;
      border: 1px solid var(--line-2);
      border-radius: 0.6rem;
      background: var(--bg);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .pref-card__custom {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      margin-top: 0.9rem;
      padding-top: 0.9rem;
      border-top: 1px solid var(--line);
      animation: pref-custom-in 160ms ease-out both;
    }
    .pref-card__toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.75rem;
      height: 2.75rem;
      margin-left: auto;
      border: 1px solid var(--line-2);
      border-radius: 50%;
      background: var(--surface);
      color: var(--ink-2);
    }
    .pref-card__toggle:hover {
      background: var(--surface-2);
    }
    .pref-card__toggle svg {
      width: 1.05rem;
      height: 1.05rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: transform 180ms ease;
    }
    .pref-card__toggle[aria-expanded='true'] svg {
      transform: rotate(180deg);
    }
    @keyframes pref-custom-in {
      from {
        opacity: 0;
        transform: translateY(-0.25rem);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .pref-card__custom {
        animation: none;
      }
      .pref-card__toggle svg {
        transition: none;
      }
    }
    .pref-card__custom-label {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--ink-2);
    }
    .pref-card__step {
      width: 2.75rem;
      height: 2.75rem;
      border: 1px solid var(--line-2);
      border-radius: 0.6rem;
      background: var(--surface-2);
      font-size: 1.1rem;
      font-weight: 700;
      line-height: 1;
    }
    .pref-card__step:hover:not(:disabled) {
      background: var(--bg-accent);
    }
    .pref-card__step:disabled {
      opacity: 0.45;
    }
    .pref-card__input {
      width: 4rem;
      height: 2.4rem;
      padding: 0 0.3rem;
      border: 1px solid var(--line-2);
      border-radius: 0.6rem;
      background: var(--surface);
      color: var(--ink);
      font: inherit;
      font-weight: 700;
      text-align: center;
    }
    .pref-card__input:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    @media (min-width: 48rem) {
      .settings-page {
        padding: 2rem 2rem 3.5rem;
      }
      .settings-page__cols {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1.25rem;
      }
      .settings-empty,
      .pref-card {
        padding: 1.15rem 1.2rem;
      }
    }
  `,
})
export class SettingsPage {
  protected readonly prefs = inject(PreferencesStore);
  protected readonly min = NEW_CARDS_PER_DAY_MIN;
  protected readonly max = NEW_CARDS_PER_DAY_MAX;
  protected readonly customOpen = signal(false);
  private readonly customInput = viewChild<ElementRef<HTMLInputElement>>('customInput');

  constructor() {
    effect(() => {
      const input = this.customInput();
      if (this.customOpen() && input) {
        input.nativeElement.focus();
      }
    });
  }

  protected toggleCustom(): void {
    this.customOpen.update((open) => !open);
  }

  protected step(delta: 1 | -1): void {
    this.prefs.setNewCardsPerDay(this.prefs.newCardsPerDay() + delta * NEW_CARDS_PER_DAY_STEP);
  }

  protected onCustom(event: Event): void {
    const input = event.target as HTMLInputElement;
    const raw = input.value.trim();
    const next = raw === '' ? this.prefs.newCardsPerDay() : Number(raw);
    this.prefs.setNewCardsPerDay(next);
    input.value = String(this.prefs.newCardsPerDay());
  }
}
