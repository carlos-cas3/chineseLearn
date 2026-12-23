import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/** 2πr con r = 16 en el viewBox 0 0 40 40. */
const RING_LENGTH = 100.53;

/**
 * Drawer lateral derecho con el progreso de la sesión.
 * Cerrado deja un asa vertical en el borde; abierto se desliza sobre la página
 * con fondo atenuado y muestra anillo, restantes, posición y detalle.
 */
@Component({
  selector: 'app-session-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeDrawer()' },
  template: `
    <div class="drawer-root">
      @if (open()) {
        <div class="drawer__scrim" data-testid="drawer-scrim" aria-hidden="true" (click)="closeDrawer()"></div>
        <dialog
          class="drawer"
          id="session-drawer"
          open
          aria-modal="true"
          aria-labelledby="session-drawer-title"
        >
          <span class="drawer__grabber" aria-hidden="true"></span>
          <div class="drawer__head">
            <hgroup class="drawer__heading">
              <p class="drawer__eyebrow">Sesión</p>
              <h2 class="drawer__title" id="session-drawer-title">Progreso</h2>
            </hgroup>
            <button
              type="button"
              class="drawer__close"
              data-testid="drawer-close"
              aria-label="Cerrar panel de progreso"
              title="Cerrar"
              (click)="closeDrawer()"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          <section class="drawer__summary" aria-label="Resumen del progreso">
            <div
              class="ring"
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
              <span class="ring__value">{{ percent() }}<small>%</small></span>
            </div>
            <div class="drawer__numbers">
              <p class="drawer__count">
                <span>Quedan</span>
                <strong>{{ remaining() }}</strong>
              </p>
              <p class="drawer__position">Tarjeta {{ position() }} de {{ total() }}</p>
            </div>
          </section>

          <div class="drawer__bar-row">
            <div class="bar" aria-hidden="true">
              <span [style.transform]="'scaleX(' + progress() + ')'"></span>
            </div>
            <span class="drawer__bar-percent" data-testid="bar-percent">{{ percent() }}%</span>
          </div>

          <dl class="drawer__facts">
            <div>
              <dt>En la sesión</dt>
              <dd>{{ total() }}</dd>
            </div>
            <div>
              <dt>Completadas</dt>
              <dd>{{ completed() }}</dd>
            </div>
            <div>
              <dt>Por repasar</dt>
              <dd>{{ remaining() }}</dd>
            </div>
          </dl>

          <div class="drawer__foot">
            <button type="button" class="drawer__back" disabled title="Retroceder: próximamente">
              <span aria-hidden="true">‹</span> Anterior
            </button>
            <span class="drawer__soon">pronto</span>
          </div>
        </dialog>
      } @else {
        <button
          type="button"
          class="drawer__handle"
          data-testid="drawer-toggle"
          aria-controls="session-drawer"
          aria-haspopup="dialog"
          [attr.aria-expanded]="open()"
          [attr.aria-label]="'Abrir progreso: ' + percent() + '%, Quedan ' + remaining()"
          title="Abrir progreso de la sesión"
          (click)="openDrawer()"
        >
          <span class="drawer__gauge" aria-hidden="true">
            <span [style.height]="percent() + '%'"></span>
          </span>
          <span class="drawer__handle-percent" aria-hidden="true">{{ percent() }}%</span>
          <span class="drawer__handle-label" aria-hidden="true">Progreso</span>
          <span class="drawer__chevron" aria-hidden="true">‹</span>
        </button>

        <button
          type="button"
          class="drawer__dock"
          data-testid="drawer-dock-toggle"
          aria-controls="session-drawer"
          aria-haspopup="dialog"
          [attr.aria-expanded]="open()"
          [attr.aria-label]="'Abrir progreso: ' + percent() + '%, Quedan ' + remaining()"
          title="Abrir progreso de la sesión"
          (click)="openDrawer()"
        >
          <span class="drawer__dock-pct" aria-hidden="true">{{ percent() }}%</span>
          <span class="drawer__dock-track" aria-hidden="true">
            <span [style.transform]="'scaleX(' + progress() + ')'"></span>
          </span>
          <span class="drawer__dock-count" aria-hidden="true">Quedan {{ remaining() }}</span>
          <span class="drawer__dock-chevron" aria-hidden="true">⌃</span>
        </button>
      }
    </div>
  `,
  styles: `
    .drawer-root {
      display: contents;
    }
    .drawer__handle {
      position: fixed;
      top: calc(4.75rem + env(safe-area-inset-top));
      right: 0;
      z-index: 15;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      padding: 0.65rem 0.45rem 0.55rem;
      border: 1px solid var(--line-2);
      border-right: 0;
      border-radius: 0.85rem 0 0 0.85rem;
      background: var(--surface);
      box-shadow: var(--shadow);
      color: var(--ink-2);
      transition:
        background-color 140ms ease-out,
        transform 140ms ease-out;
    }
    .drawer__handle:hover {
      background: var(--surface-2);
      transform: translateX(-2px);
    }
    .drawer__gauge {
      display: flex;
      align-items: flex-end;
      width: 0.28rem;
      height: 2.4rem;
      border-radius: 99rem;
      background: var(--track);
      overflow: hidden;
    }
    .drawer__gauge span {
      display: block;
      width: 100%;
      border-radius: 99rem;
      background: var(--accent);
      transition: height 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .drawer__handle-percent {
      font-size: 0.58rem;
      font-weight: 650;
      color: var(--ink-2);
      font-variant-numeric: tabular-nums;
    }
    .drawer__handle-label {
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      font-size: 0.64rem;
      font-weight: 650;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .drawer__chevron {
      font-size: 0.95rem;
      line-height: 1;
      color: var(--ink-3);
    }
    .drawer__dock {
      display: none;
    }
    .drawer__grabber {
      display: none;
    }
    .drawer__scrim {
      position: fixed;
      inset: 0;
      z-index: 25;
      background: rgb(35 16 26 / 32%);
      animation: scrim-in 160ms ease-out both;
    }
    .drawer {
      position: fixed;
      inset: auto;
      top: 0;
      right: 0;
      bottom: 0;
      z-index: 30;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      width: min(21rem, calc(100vw - 2.5rem));
      max-width: none;
      max-height: none;
      height: auto;
      margin: 0;
      padding: calc(1.3rem + env(safe-area-inset-top)) 1.25rem calc(1.35rem + env(safe-area-inset-bottom)) 1.4rem;
      border: 0;
      border-left: 1px solid var(--line-2);
      background: var(--surface);
      color: inherit;
      box-shadow: -22px 0 48px -28px rgb(45 20 30 / 55%);
      overflow-y: auto;
      animation: drawer-in 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes drawer-in {
      from {
        transform: translateX(100%);
      }
      to {
        transform: none;
      }
    }
    @keyframes scrim-in {
      from {
        opacity: 0;
      }
      to {
        opacity: 1;
      }
    }
    .drawer__head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .drawer__heading {
      margin: 0;
    }
    .drawer__eyebrow {
      margin: 0;
      font-size: 0.6rem;
      font-weight: 650;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    .drawer__title {
      margin: 0.08rem 0 0;
      font-size: 1.2rem;
      font-weight: 700;
    }
    .drawer__close {
      display: grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      border: 1px solid var(--line);
      border-radius: 50%;
      background: var(--surface-2);
      color: var(--ink-2);
      font-size: 1.15rem;
      line-height: 1;
    }
    .drawer__close:hover {
      background: var(--bg-accent);
    }
    .drawer__summary {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.25rem 0 0.1rem;
    }
    .ring {
      position: relative;
      display: grid;
      place-items: center;
      flex: none;
      width: 5rem;
      height: 5rem;
    }
    .ring svg {
      width: 100%;
      height: 100%;
      transform: rotate(-90deg);
    }
    .ring circle {
      fill: none;
      stroke-width: 3.2;
    }
    .ring__track {
      stroke: var(--track);
    }
    .ring__fill {
      stroke: var(--accent);
      stroke-linecap: round;
      transition: stroke-dashoffset 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .ring__value {
      position: absolute;
      font-size: 1.1rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .ring__value small {
      font-size: 0.68rem;
      font-weight: 650;
      color: var(--ink-2);
    }
    .drawer__numbers {
      min-width: 0;
    }
    .drawer__count {
      margin: 0;
    }
    .drawer__count span {
      display: block;
      font-size: 0.6rem;
      font-weight: 650;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    .drawer__count strong {
      display: block;
      font-size: 1.85rem;
      line-height: 1.05;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .drawer__position {
      margin: 0.3rem 0 0;
      font-size: 0.82rem;
      color: var(--ink-2);
      font-variant-numeric: tabular-nums;
    }
    .drawer__bar-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .bar {
      flex: 1;
      height: 0.4rem;
      border-radius: 99rem;
      background: var(--track);
      overflow: hidden;
    }
    .bar span {
      display: block;
      height: 100%;
      background: var(--accent);
      transform-origin: left center;
      transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .drawer__bar-percent {
      min-width: 2.4rem;
      text-align: right;
      font-size: 0.82rem;
      font-weight: 650;
      color: var(--ink-2);
      font-variant-numeric: tabular-nums;
    }
    .drawer__facts {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.5rem;
      margin: 0;
    }
    .drawer__facts div {
      padding: 0.65rem 0.55rem;
      border: 1px solid var(--line);
      border-radius: 0.85rem;
      background: var(--surface-2);
    }
    .drawer__facts dt {
      font-size: 0.56rem;
      font-weight: 650;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    .drawer__facts dd {
      margin: 0.2rem 0 0;
      font-size: 1.05rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .drawer__foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-top: auto;
      padding-top: 1rem;
      border-top: 1px solid var(--line);
    }
    .drawer__back {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.45rem 0.8rem;
      border: 1px solid var(--line);
      border-radius: 99rem;
      background: var(--surface-2);
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--ink-2);
    }
    .drawer__back:disabled {
      opacity: 0.68;
    }
    .drawer__soon {
      font-size: 0.58rem;
      font-weight: 650;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    @media (min-width: 48rem) {
      .drawer__handle {
        top: 5.75rem;
      }
    }
    @media (max-width: 47.99rem) {
      .drawer__handle {
        display: none;
      }
      .drawer__dock {
        position: fixed;
        left: 1rem;
        right: 1rem;
        bottom: calc(0.75rem + env(safe-area-inset-bottom));
        z-index: 15;
        display: flex;
        align-items: center;
        gap: 0.65rem;
        padding: 0.65rem 0.85rem;
        border: 1px solid var(--line-2);
        border-radius: 1rem;
        background: var(--surface);
        box-shadow: var(--shadow);
        color: var(--ink);
        text-align: left;
      }
      .drawer__dock-pct {
        min-width: 2rem;
        font-size: 0.76rem;
        font-weight: 700;
        color: var(--accent-ink);
        font-variant-numeric: tabular-nums;
      }
      .drawer__dock-track {
        flex: 1;
        height: 0.34rem;
        border-radius: 99rem;
        background: var(--track);
        overflow: hidden;
      }
      .drawer__dock-track span {
        display: block;
        height: 100%;
        background: var(--accent);
        transform-origin: left center;
        transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .drawer__dock-count {
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--ink-2);
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      .drawer__dock-chevron {
        font-size: 0.9rem;
        line-height: 1;
        color: var(--ink-3);
      }
      .drawer__grabber {
        display: block;
        flex: none;
        width: 2.4rem;
        height: 0.26rem;
        margin: -0.25rem auto -0.15rem;
        border-radius: 99rem;
        background: var(--line-2);
      }
      .drawer {
        top: auto;
        left: 0;
        right: 0;
        bottom: 0;
        width: auto;
        max-height: min(78vh, 34rem);
        gap: 0.9rem;
        padding: 1rem 1.1rem calc(1rem + env(safe-area-inset-bottom));
        border-left: 0;
        border-top: 1px solid var(--line-2);
        border-radius: 1.35rem 1.35rem 0 0;
        box-shadow: 0 -22px 48px -28px rgb(45 20 30 / 55%);
        animation-name: sheet-in;
      }
      @keyframes sheet-in {
        from {
          transform: translateY(100%);
        }
        to {
          transform: none;
        }
      }
      .drawer__facts {
        display: none;
      }
      .drawer__foot {
        margin-top: 0;
        padding-top: 0.85rem;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .drawer,
      .drawer__scrim {
        animation: none;
      }
      .drawer__gauge span,
      .drawer__handle,
      .ring__fill,
      .bar span,
      .drawer__dock-track span {
        transition: none;
      }
    }
  `,
})
export class SessionDrawer {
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
  protected readonly completed = computed(() => Math.max(this.total() - this.remaining(), 0));
  protected readonly ringOffset = computed(() => {
    const progress = Math.max(0, Math.min(1, this.progress()));
    return RING_LENGTH * (1 - progress);
  });

  protected openDrawer(): void {
    this.open.set(true);
  }

  protected closeDrawer(): void {
    this.open.set(false);
  }
}
