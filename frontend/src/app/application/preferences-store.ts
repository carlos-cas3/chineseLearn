import { Injectable, signal } from '@angular/core';

export const NEW_CARDS_PER_DAY_KEY = 'chineselearn.newCardsPerDay';
export const NEW_CARDS_PER_DAY_DEFAULT = 10;
export const NEW_CARDS_PER_DAY_MIN = 1;
export const NEW_CARDS_PER_DAY_MAX = 50;
export const NEW_CARDS_PER_DAY_STEP = 5;

/** Lleva cualquier valor al entero permitido; si no es un número, devuelve el valor por defecto. */
export function clampNewCardsPerDay(value: number): number {
  if (!Number.isFinite(value)) {
    return NEW_CARDS_PER_DAY_DEFAULT;
  }
  return Math.min(NEW_CARDS_PER_DAY_MAX, Math.max(NEW_CARDS_PER_DAY_MIN, Math.round(value)));
}

function readStored(): number {
  try {
    const raw = globalThis.localStorage?.getItem(NEW_CARDS_PER_DAY_KEY);
    if (raw == null || raw === '') {
      return NEW_CARDS_PER_DAY_DEFAULT;
    }
    return clampNewCardsPerDay(Number(raw));
  } catch {
    return NEW_CARDS_PER_DAY_DEFAULT;
  }
}

/**
 * Preferencias del usuario guardadas en el navegador (localStorage).
 * La cuota de tarjetas nuevas al día queda guardada aquí; aplicarla a la cola
 * de repaso depende de que la API distinga tarjetas nuevas de repasos.
 */
@Injectable({ providedIn: 'root' })
export class PreferencesStore {
  private readonly newCards = signal(readStored());
  readonly newCardsPerDay = this.newCards.asReadonly();

  setNewCardsPerDay(value: number): void {
    const next = clampNewCardsPerDay(value);
    this.newCards.set(next);
    try {
      globalThis.localStorage?.setItem(NEW_CARDS_PER_DAY_KEY, String(next));
    } catch {
      // Sin almacenamiento disponible (modo privado): la preferencia vive solo en memoria.
    }
  }
}
