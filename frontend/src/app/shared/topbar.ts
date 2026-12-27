import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Barra superior compartida por las vistas. La pestaña de Repaso y el botón de
 * ajustes (solo icono, con tooltip) son enlaces; el estado activo se pasa por input.
 */
@Component({
  selector: 'app-topbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <header class="navbar">
      <div class="navbar__inner">
        <p class="navbar__brand">chinese<span>Learn</span></p>
        <nav class="navbar__modes" aria-label="Modos de estudio">
          <a
            class="mode"
            routerLink="/review"
            [class.mode--active]="active() === 'review'"
            [attr.aria-current]="active() === 'review' ? 'page' : null"
          >
            Repaso
          </a>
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
        <div class="navbar__end">
          <dl class="navbar__level">
            <dt class="navbar__level-label">Nivel</dt>
            <dd class="navbar__level-value">HSK 1</dd>
          </dl>
          <a
            class="navbar__settings"
            data-testid="settings-toggle"
            routerLink="/settings"
            [class.navbar__settings--active]="active() === 'settings'"
            [attr.aria-current]="active() === 'settings' ? 'page' : null"
            aria-label="Ajustes y preferencias"
            title="Ajustes y preferencias"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path
                fill-rule="evenodd"
                d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1zM12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10Z"
              />
            </svg>
          </a>
        </div>
      </div>
    </header>
  `,
  styles: `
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
      text-decoration: none;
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
    .navbar a:focus-visible,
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
    .navbar__end {
      justify-self: end;
      display: flex;
      align-items: stretch;
      gap: 0.8rem;
      min-width: 0;
      min-height: 2.1rem;
    }
    .navbar__level {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      justify-content: center;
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
    .navbar__settings {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      align-self: stretch;
      padding: 0 0.62rem;
      border: 1px solid transparent;
      border-radius: 99rem;
      background: transparent;
      color: #ffffff;
      text-decoration: none;
    }
    .navbar__settings svg {
      width: 1.05rem;
      height: 1.05rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.9;
      stroke-linecap: round;
    }
    .navbar__settings:hover svg {
      opacity: 0.85;
    }
    .navbar__settings--active,
    .navbar__settings:focus-visible {
      border-color: rgb(255 255 255 / 28%);
      background: rgb(0 0 0 / 22%);
      outline: none;
    }
    .navbar__settings--active svg,
    .navbar__settings:focus-visible svg {
      fill: #ffffff;
      opacity: 1;
    }
    @media (min-width: 48rem) {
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
      .navbar__end {
        min-height: 2.65rem;
      }
      .navbar__settings {
        padding: 0 0.78rem;
      }
      .navbar__settings svg {
        width: 1.15rem;
        height: 1.15rem;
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
      .navbar__settings {
        padding: 0 0.5rem;
      }
    }
    @media (max-width: 18rem) {
      .navbar__inner {
        gap: 0.16rem;
        padding-inline: 0.45rem;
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
      .navbar__settings {
        padding: 0 0.34rem;
      }
      .navbar__settings svg {
        width: 0.9rem;
        height: 0.9rem;
      }
    }
  `,
})
export class Topbar {
  /** Vista activa: resalta Repaso o el botón de ajustes. */
  readonly active = input<'review' | 'settings'>('review');
}
