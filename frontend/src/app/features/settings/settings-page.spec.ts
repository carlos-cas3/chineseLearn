import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  NEW_CARDS_PER_DAY_DEFAULT,
  NEW_CARDS_PER_DAY_KEY,
  NEW_CARDS_PER_DAY_MAX,
  PreferencesStore,
} from '../../application/preferences-store';
import { SettingsPage } from './settings-page';

async function setup(): Promise<{ fixture: ComponentFixture<SettingsPage>; el: HTMLElement }> {
  await TestBed.configureTestingModule({
    imports: [SettingsPage],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(SettingsPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('SettingsPage', () => {
  afterEach(() => localStorage.removeItem(NEW_CARDS_PER_DAY_KEY));

  it('es una vista propia con la barra superior y el botón de ajustes activo', async () => {
    localStorage.removeItem(NEW_CARDS_PER_DAY_KEY);
    const { el } = await setup();

    const header = el.querySelector(':scope > app-topbar header.navbar')!;
    expect(header).not.toBeNull();
    const heading = el.querySelector('main.settings-page h1')!;
    expect(heading.textContent).toBe('Ajustes y preferencias');
    expect(heading.classList.contains('sr-only')).toBe(true);

    const modes = header.querySelector('nav.navbar__modes')!;
    const review = modes.querySelector<HTMLAnchorElement>('a.mode')!;
    expect(review.textContent?.trim()).toBe('Repaso');
    expect(review.getAttribute('href')).toBe('/review');
    expect(review.classList.contains('mode--active')).toBe(false);
    expect(review.getAttribute('aria-current')).toBeNull();

    const settings = header.querySelector<HTMLAnchorElement>('[data-testid="settings-toggle"]')!;
    expect(settings.tagName).toBe('A');
    expect(settings.getAttribute('href')).toBe('/settings');
    expect(settings.getAttribute('title')).toBe('Ajustes y preferencias');
    expect(settings.getAttribute('aria-label')).toBe('Ajustes y preferencias');
    expect(settings.textContent?.trim()).toBe('');
    expect(settings.querySelector('svg')).not.toBeNull();
    expect(settings.classList.contains('navbar__settings--active')).toBe(true);
    expect(settings.getAttribute('aria-current')).toBe('page');

    expect(el.querySelector('.settings-page__back')).toBeNull();
    expect(el.querySelector('.settings-page__eyebrow')).toBeNull();
    expect(el.querySelector('.settings-page__lead')).toBeNull();
    expect(el.querySelector('dialog')).toBeNull();
  });

  it('muestra las dos columnas con la preferencia de palabras nuevas en 10 por defecto', async () => {
    localStorage.removeItem(NEW_CARDS_PER_DAY_KEY);
    const { el } = await setup();

    const cols = Array.from(el.querySelectorAll('section.settings-page__col'));
    expect(cols).toHaveLength(2);
    expect(cols[0].querySelector('h2')?.textContent).toBe('Ajustes');
    expect(cols[0].querySelector('[data-testid="settings-adjust-placeholder"]')?.textContent).toContain(
      'Próximamente',
    );
    expect(cols[1].querySelector('h2')?.textContent).toBe('Preferencias');

    const card = cols[1].querySelector<HTMLElement>('[data-testid="pref-new-cards"]')!;
    expect(card.querySelector('h3')?.textContent).toBe('Palabras nuevas al día');
    expect(card.querySelector('.pref-card__hint')?.textContent).toContain('Por defecto, 10');
    const input = card.querySelector<HTMLInputElement>('[data-testid="pref-input"]')!;
    expect(input.value).toBe(String(NEW_CARDS_PER_DAY_DEFAULT));
    expect(input.min).toBe('1');
    expect(input.max).toBe('50');
    expect(input.getAttribute('aria-label')).toBe('Palabras nuevas al día');
  });

  it('ajusta la preferencia con botones y campo, la limita a 1–50 y la guarda', async () => {
    localStorage.removeItem(NEW_CARDS_PER_DAY_KEY);
    const { fixture, el } = await setup();

    const input = (): HTMLInputElement => el.querySelector<HTMLInputElement>('[data-testid="pref-input"]')!;
    const inc = el.querySelector<HTMLButtonElement>('[data-testid="pref-inc"]')!;
    const dec = el.querySelector<HTMLButtonElement>('[data-testid="pref-dec"]')!;

    inc.click();
    fixture.detectChanges();
    expect(input().value).toBe('11');
    expect(localStorage.getItem(NEW_CARDS_PER_DAY_KEY)).toBe('11');

    dec.click();
    fixture.detectChanges();
    expect(input().value).toBe('10');

    input().value = '25';
    input().dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(input().value).toBe('25');
    expect(localStorage.getItem(NEW_CARDS_PER_DAY_KEY)).toBe('25');

    input().value = '999';
    input().dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(input().value).toBe(String(NEW_CARDS_PER_DAY_MAX));
    expect(inc.disabled).toBe(true);

    input().value = '0';
    input().dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(input().value).toBe('1');
    expect(dec.disabled).toBe(true);
  });

  it('lee la preferencia guardada y cae al valor por defecto si no es válida', () => {
    localStorage.setItem(NEW_CARDS_PER_DAY_KEY, '25');
    expect(new PreferencesStore().newCardsPerDay()).toBe(25);

    localStorage.setItem(NEW_CARDS_PER_DAY_KEY, 'no-es-numero');
    expect(new PreferencesStore().newCardsPerDay()).toBe(NEW_CARDS_PER_DAY_DEFAULT);

    localStorage.setItem(NEW_CARDS_PER_DAY_KEY, '999');
    expect(new PreferencesStore().newCardsPerDay()).toBe(NEW_CARDS_PER_DAY_MAX);
  });
});
