import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/** 2πr con r = 16 en el viewBox 0 0 40 40. */
const RING_LENGTH = 100.53;

/**
 * Panel plegable de la derecha con el progreso de la sesión.
 * Plegado muestra un anillo y cuántas tarjetas quedan; desplegado detalla
 * porcentaje, posición y deja el lugar para retroceder.
 */
@Component({
  selector: 'app-session-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div id="session-panel">
      @if (open()) {
        <section class="panel__card" role="region" aria-label="Progreso de la sesión">
          <header class="panel__head">
            <div>
              <p class="panel__eyebrow">Sesión</p>
              <h2 class="panel__title">Progreso</h2>
            </div>
            <button
              type="button"
              class="panel__close"
              data-testid="panel-close"
              aria-label="Plegar panel de progreso"
              title="Plegar"
              (click)="closePanel()"
            >
              <span aria-hidden="true">›</span>
            </button>
          </header>

          <div class="panel__summary">
            <div
              class="ring ring--lg"
              role="progressbar"
              aria-label="Progreso de la sesión"
              aria-valuemin="0"
              [attr.aria-valuemax]="total()"
              [attr.aria-valuenow]="position()"
              [attr.aria-valuetext]="position() + ' de ' + total()"
            >
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle class="ring__track" cx="20" cy="20" r="16"></circle>
                <circle
                  class="ring__fill"
                  cx="20"
                  cy="20"
                  r="16"
                  [attr.stroke-dasharray]="ringLength"
                  [attr.stroke-dashoffset]="ringOffset()"
                ></circle>
              </svg>
              <span class="ring__value">{{ percent() }}%</span>
            </div>
            <div class="panel__numbers">
              <p class="panel__count">
                <span>Quedan</span>
                <strong>{{ remaining() }}</strong>
              </p>
              <p class="panel__position">Tarjeta {{ position() }} de {{ total() }}</p>
            </div>
          </div>

          <div class="bar" aria-hidden="true">
            <span [style.transform]="'scaleX(' + progress() + ')'"></span>
          </div>

          <footer class="panel__foot">
            <button type="button" class="panel__back" disabled title="Retroceder: próximamente">
              <span aria-hidden="true">‹</span> Anterior
            </button>
            <span class="panel__soon">pronto</span>
          </footer>
        </section>
      } @else {
        <button
          type="button"
          class="panel__tab"
          data-testid="panel-toggle"
          aria-controls="session-panel"
          [attr.aria-expanded]="open()"
          [attr.aria-label]="'Ver progreso: Quedan ' + remaining()"
          title="Ver progreso de la sesión"
          (click)="openPanel()"
        >
          <span
            class="ring ring--sm"
            role="progressbar"
            aria-label="Progreso de la sesión"
            aria-valuemin="0"
            [attr.aria-valuemax]="total()"
            [attr.aria-valuenow]="position()"
            [attr.aria-valuetext]="position() + ' de ' + total()"
          >
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <circle class="ring__track" cx="20" cy="20" r="16"></circle>
              <circle
                class="ring__fill"
                cx="20"
                cy="20"
                r="16"
                [attr.stroke-dasharray]="ringLength"
                [attr.stroke-dashoffset]="ringOffset()"
              ></circle>
            </svg>
          </span>
          <span class="panel__tab-text">
            <span class="panel__tab-label">Quedan</span>
            <span class="panel__tab-count">{{ remaining() }}</span>
          </span>
          <span class="panel__chevron" aria-hidden="true">‹</span>
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      top: calc(4.6rem + env(safe-area-inset-top));
      right: 0;
      z-index: 20;
      display: block;
      max-width: calc(100vw - 1rem);
      color: var(--ink);
    }
    .panel__tab {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.5rem 0.7rem 0.5rem 0.75rem;
      border: 1px solid var(--line-2);
      border-right: 0;
      border-radius: 1rem 0 0 1rem;
      background: var(--surface);
      box-shadow: var(--shadow);
      text-align: left;
      color: var(--ink);
      transition:
        background-color 140ms ease-out,
        transform 120ms ease-out;
    }
    .panel__tab:hover {
      background: var(--surface-2);
    }
    .panel__tab:active {
      transform: translateX(1px);
    }
    .panel__tab-text {
      display: flex;
      flex-direction: column;
      line-height: 1.05;
    }
    .panel__tab-label {
      font-size: 0.58rem;
      font-weight: 650;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    .panel__tab-count {
      font-size: 0.98rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .panel__chevron {
      color: var(--ink-3);
      font-size: 1rem;
      line-height: 1;
    }
    .ring {
      position: relative;
      display: grid;
      place-items: center;
      flex: none;
    }
    .ring--sm {
      width: 2.3rem;
      height: 2.3rem;
    }
    .ring--lg {
      width: 4.2rem;
      height: 4.2rem;
    }
    .ring svg {
      width: 100%;
      height: 100%;
      transform: rotate(-90deg);
    }
    .ring circle {
      fill: none;
      stroke-width: 3.4;
    }
    .ring__track {
      stroke: #e6dac6;
    }
    .ring__fill {
      stroke: var(--accent);
      stroke-linecap: round;
      transition: stroke-dashoffset 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .ring__value {
      position: absolute;
      font-size: 0.92rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .panel__card {
      width: min(17.5rem, calc(100vw - 1.25rem));
      padding: 1rem 1rem 0.95rem 1.1rem;
      border: 1px solid var(--line-2);
      border-right: 0;
      border-radius: 1.15rem 0 0 1.15rem;
      background: var(--surface);
      box-shadow: var(--shadow);
      animation: panel-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes panel-in {
      from {
        opacity: 0;
        transform: translateX(10px);
      }
      to {
        opacity: 1;
        transform: none;
      }
    }
    .panel__head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .panel__eyebrow {
      margin: 0;
      font-size: 0.58rem;
      font-weight: 650;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    .panel__title {
      margin: 0.05rem 0 0;
      font-size: 1.02rem;
      font-weight: 700;
    }
    .panel__close {
      display: grid;
      place-items: center;
      width: 1.85rem;
      height: 1.85rem;
      border: 1px solid var(--line);
      border-radius: 50%;
      background: var(--surface-2);
      color: var(--ink-2);
      font-size: 1.05rem;
      line-height: 1;
    }
    .panel__close:hover {
      background: var(--bg-accent);
    }
    .panel__summary {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      margin-top: 0.8rem;
    }
    .panel__numbers {
      min-width: 0;
    }
    .panel__count {
      margin: 0;
    }
    .panel__count span {
      display: block;
      font-size: 0.58rem;
      font-weight: 650;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    .panel__count strong {
      display: block;
      font-size: 1.6rem;
      line-height: 1.05;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .panel__position {
      margin: 0.25rem 0 0;
      font-size: 0.78rem;
      color: var(--ink-2);
      font-variant-numeric: tabular-nums;
    }
    .bar {
      height: 0.36rem;
      margin-top: 0.85rem;
      border-radius: 99rem;
      background: #e6dac6;
      overflow: hidden;
    }
    .bar span {
      display: block;
      height: 100%;
      background: var(--accent);
      transform-origin: left center;
      transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .panel__foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      margin-top: 0.85rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--line);
    }
    .panel__back {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.4rem 0.7rem;
      border: 1px solid var(--line);
      border-radius: 99rem;
      background: var(--surface-2);
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--ink-2);
    }
    .panel__back:disabled {
      opacity: 0.68;
    }
    .panel__soon {
      font-size: 0.58rem;
      font-weight: 650;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    @media (min-width: 48rem) {
      :host {
        top: 5.75rem;
        right: clamp(1.25rem, 3vw, 2.5rem);
      }
      .panel__tab {
        gap: 0.65rem;
        padding: 0.6rem 0.8rem 0.6rem 0.75rem;
        border-right: 1px solid var(--line-2);
        border-radius: 1rem;
      }
      .panel__card {
        width: 17.5rem;
        padding: 1.15rem 1.15rem 1rem 1.25rem;
        border-right: 1px solid var(--line-2);
        border-radius: 1.15rem;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .panel__card {
        animation: none;
      }
      .ring__fill,
      .bar span,
      .panel__tab {
        transition: none;
      }
    }
  `,
})
export class SessionPanel {
  readonly remaining = input.required<number>();
  readonly total = input.required<number>();
  readonly position = input.required<number>();

  protected readonly open = signal(false);
  protected readonly ringLength = RING_LENGTH;
  protected readonly progress = computed(() => {
    const total = this.total();
    return total === 0 ? 0 : this.position() / total;
  });
  protected readonly percent = computed(() => Math.round(this.progress() * 100));
  protected readonly ringOffset = computed(() => {
    const progress = Math.max(0, Math.min(1, this.progress()));
    return RING_LENGTH * (1 - progress);
  });

  protected openPanel(): void {
    this.open.set(true);
  }

  protected closePanel(): void {
    this.open.set(false);
  }
}
