import { Injectable, computed, inject, signal } from '@angular/core';
import { DueCard, Rating, ReviewRequest } from '../core/domain/models';
import { REVIEW_API } from '../core/ports/review-api';

/** Estado y casos de uso de la sesión de repaso (D3). */
@Injectable({ providedIn: 'root' })
export class ReviewSession {
  private readonly api = inject(REVIEW_API);

  private readonly queue = signal<DueCard[]>([]);
  private readonly index = signal(0);
  private readonly loading = signal(false);
  private readonly submitting = signal(false);
  private readonly error = signal<string | null>(null);
  private readonly revealed = signal(false);
  private readonly audioPlayed = signal(false);

  private shownAt = 0;
  // Se conserva entre reintentos del mismo repaso para que clientReviewId
  // haga idempotente el reenvío (D11).
  private pendingId: string | null = null;

  readonly current = computed<DueCard | null>(() => this.queue()[this.index()] ?? null);
  readonly isRevealed = this.revealed.asReadonly();
  readonly isLoading = this.loading.asReadonly();
  readonly isSubmitting = this.submitting.asReadonly();
  readonly errorMessage = this.error.asReadonly();
  readonly remaining = computed(() => Math.max(this.queue().length - this.index(), 0));
  readonly total = computed(() => this.queue().length);

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const due = await this.api.getDueQueue();
      this.queue.set(due);
      this.index.set(0);
      this.pendingId = null;
      this.resetCardState();
    } catch {
      this.error.set('No se pudo cargar la cola de repaso.');
    } finally {
      this.loading.set(false);
    }
  }

  reveal(): void {
    if (!this.current() || this.revealed()) {
      return;
    }
    this.revealed.set(true);
  }

  markAudioPlayed(): void {
    this.audioPlayed.set(true);
  }

  async rate(rating: Rating): Promise<void> {
    const card = this.current();
    if (!card || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.pendingId ??= crypto.randomUUID();

    const request: ReviewRequest = {
      clientReviewId: this.pendingId,
      cardId: card.cardId,
      rating,
      reviewedAt: new Date().toISOString(),
      durationMs: Math.max(Date.now() - this.shownAt, 0),
      audioPlayed: this.audioPlayed(),
    };

    try {
      await this.api.submitReview(request);
      this.index.update((i) => i + 1);
      this.pendingId = null;
      this.resetCardState();
    } catch {
      this.error.set('No se pudo guardar el repaso. Inténtalo de nuevo.');
    } finally {
      this.submitting.set(false);
    }
  }

  private resetCardState(): void {
    this.revealed.set(false);
    this.audioPlayed.set(false);
    this.shownAt = Date.now();
  }
}
