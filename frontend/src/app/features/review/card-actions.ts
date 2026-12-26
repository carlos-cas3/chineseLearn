import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

export type CardActionIcon = 'flag' | 'edit' | 'delete' | 'book';

export interface CardAction {
  readonly id: string;
  readonly label: string;
  readonly icon: CardActionIcon;
  readonly disabled?: boolean;
  /** Acción de alternancia: se anuncia como casilla de menú y muestra si está activa. */
  readonly toggle?: boolean;
  readonly active?: boolean;
}

/**
 * Botón circular que despliega las acciones de la tarjeta fuera de ella.
 * Cerrado queda en la esquina superior derecha; abierto reparte las acciones
 * en abanico (hacia abajo en móvil, en arco a la derecha en escritorio).
 */
@Component({
  selector: 'app-card-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    <div class="actions" [class.actions--open]="open()" [attr.data-count]="actions().length">
      <button
        type="button"
        class="actions__trigger"
        data-testid="card-actions-toggle"
        aria-haspopup="menu"
        aria-controls="card-actions-menu"
        [attr.aria-expanded]="open()"
        [attr.aria-label]="open() ? 'Cerrar acciones de la tarjeta' : 'Acciones de la tarjeta'"
        [title]="open() ? 'Cerrar acciones' : 'Acciones de la tarjeta'"
        (click)="toggle()"
      >
        <svg class="actions__icon" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 4.5v11M4.5 10h11" />
        </svg>
      </button>

      <div
        class="actions__menu"
        id="card-actions-menu"
        data-testid="card-actions-menu"
        role="menu"
        aria-label="Acciones de la tarjeta"
        [attr.inert]="open() ? null : ''"
      >
        @for (action of actions(); track action.id; let i = $index) {
          <button
            type="button"
            class="actions__item"
            data-testid="card-action"
            [class.actions__item--active]="action.active"
            [attr.role]="action.toggle ? 'menuitemcheckbox' : 'menuitem'"
            [attr.aria-checked]="action.toggle ? (action.active ? 'true' : 'false') : null"
            [attr.data-action]="action.id"
            [attr.data-slot]="i"
            [attr.aria-label]="action.label"
            [title]="action.label"
            [disabled]="action.disabled"
            (click)="select(action)"
          >
            @switch (action.icon) {
              @case ('flag') {
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M5.5 16.2V3.8" />
                  <path d="M5.5 4.4h8.2l-1.7 2.9 1.8 3H5.5" />
                </svg>
              }
              @case ('edit') {
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M12.9 4.2l2.9 2.9-8.1 8.1-3.7.8.8-3.7z" />
                  <path d="M11.4 5.7l2.9 2.9" />
                </svg>
              }
              @case ('delete') {
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M4.6 6.4h10.8" />
                  <path d="M8 6.4V4.5h4v1.9" />
                  <path d="M6.4 6.4l.6 9.2h6l.6-9.2" />
                  <path d="M8.6 9v4.1M11.4 9v4.1" />
                </svg>
              }
              @case ('book') {
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M10 5.4C8.5 4.4 6.4 4.2 4.4 4.7v9.8c2-.5 4.1-.3 5.6.7 1.5-1 3.6-1.2 5.6-.7V4.7c-2-.5-4.1-.3-5.6.7Z" />
                  <path d="M10 5.4v9.8" />
                </svg>
              }
            }
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      position: relative;
      z-index: 5;
      display: block;
      width: 2.75rem;
      height: 2.75rem;
    }
    .actions {
      position: relative;
      width: 100%;
      height: 100%;
    }
    .actions__trigger {
      position: relative;
      z-index: 2;
      display: grid;
      place-items: center;
      width: 2.75rem;
      height: 2.75rem;
      border: 1px solid var(--line-2);
      border-radius: 50%;
      background: var(--surface);
      color: var(--ink-2);
      box-shadow: var(--shadow);
      transition:
        transform 140ms ease-out,
        background-color 140ms ease-out,
        color 140ms ease-out,
        border-color 140ms ease-out;
    }
    .actions__trigger:hover {
      background: var(--surface-2);
    }
    .actions--open .actions__trigger {
      border-color: var(--accent);
      background: var(--accent);
      color: #ffffff;
    }
    .actions__icon {
      width: 1.15rem;
      height: 1.15rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .actions--open .actions__icon {
      transform: rotate(45deg);
    }
    .actions__menu {
      position: absolute;
      inset: 0;
    }
    .actions__item {
      position: absolute;
      top: 50%;
      left: 50%;
      display: grid;
      place-items: center;
      width: 2.5rem;
      height: 2.5rem;
      margin: -1.25rem 0 0 -1.25rem;
      border: 1px solid var(--line-2);
      border-radius: 50%;
      background: var(--surface);
      color: var(--ink-2);
      box-shadow: var(--shadow);
      opacity: 0;
      visibility: hidden;
      transform: translate(0, 0) scale(0.45);
      transition:
        transform 200ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 140ms ease-out,
        background-color 140ms ease-out,
        visibility 0s linear 220ms;
    }
    .actions__item svg {
      width: 1.1rem;
      height: 1.1rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.7;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .actions--open .actions__item {
      opacity: 1;
      visibility: visible;
      transform: translate(var(--tx, 0), var(--ty, 0)) scale(1);
      transition:
        transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 140ms ease-out,
        background-color 140ms ease-out,
        visibility 0s;
    }
    .actions--open .actions__item:hover {
      background: var(--surface-2);
    }
    .actions__item--active,
    .actions--open .actions__item--active:hover {
      border-color: var(--accent-ink);
      background: #dbe8fb;
      color: var(--accent-ink);
    }
    .actions__item:disabled {
      opacity: 0.45;
    }
    .actions__item[data-slot='0'] {
      --tx: 0;
      --ty: 3.75rem;
    }
    .actions__item[data-slot='1'] {
      --tx: 0;
      --ty: 7rem;
    }
    .actions__item[data-slot='2'] {
      --tx: 0;
      --ty: 10.25rem;
    }
    .actions__item[data-slot='3'] {
      --tx: 0;
      --ty: 13.5rem;
    }
    .actions[data-count='3'] .actions__item[data-slot='0'] {
      --tx: 0;
      --ty: 3.75rem;
    }
    .actions[data-count='3'] .actions__item[data-slot='1'] {
      --tx: 0;
      --ty: 7rem;
    }
    .actions[data-count='3'] .actions__item[data-slot='2'] {
      --tx: 0;
      --ty: 10.25rem;
    }
    .actions--open .actions__item[data-slot='0'] {
      transition-delay: 0ms;
    }
    .actions--open .actions__item[data-slot='1'] {
      transition-delay: 30ms;
    }
    .actions--open .actions__item[data-slot='2'] {
      transition-delay: 60ms;
    }
    .actions--open .actions__item[data-slot='3'] {
      transition-delay: 90ms;
    }
    @media (min-width: 48rem) {
      .actions__item[data-slot='0'] {
        --tx: 2.1rem;
        --ty: -3.86rem;
      }
      .actions__item[data-slot='1'] {
        --tx: 4.1rem;
        --ty: -1.6rem;
      }
      .actions__item[data-slot='2'] {
        --tx: 4.1rem;
        --ty: 1.6rem;
      }
      .actions__item[data-slot='3'] {
        --tx: 2.1rem;
        --ty: 3.86rem;
      }
      .actions[data-count='3'] .actions__item[data-slot='0'] {
        --tx: 2.76rem;
        --ty: -2.76rem;
      }
      .actions[data-count='3'] .actions__item[data-slot='1'] {
        --tx: 3.9rem;
        --ty: 0;
      }
      .actions[data-count='3'] .actions__item[data-slot='2'] {
        --tx: 2.76rem;
        --ty: 2.76rem;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .actions__trigger,
      .actions__icon,
      .actions__item {
        transition: none;
      }
    }
  `,
})
export class CardActions {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly actions = input.required<readonly CardAction[]>();
  readonly cardId = input<string | number | null>(null);
  readonly actionSelected = output<CardAction>();
  protected readonly open = signal(false);

  constructor() {
    effect(() => {
      this.cardId();
      this.open.set(false);
    });
  }

  protected toggle(): void {
    this.open.update((value) => !value);
  }

  protected select(action: CardAction): void {
    if (action.disabled) {
      return;
    }
    this.open.set(false);
    this.actionSelected.emit(action);
  }

  protected onEscape(): void {
    if (!this.open()) {
      return;
    }
    this.open.set(false);
    this.host.nativeElement.querySelector<HTMLButtonElement>('.actions__trigger')?.focus();
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (!this.open()) {
      return;
    }
    const target = event.target;
    if (target instanceof Node && this.host.nativeElement.contains(target)) {
      return;
    }
    this.open.set(false);
  }
}
