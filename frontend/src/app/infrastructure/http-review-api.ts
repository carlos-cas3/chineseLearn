import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DueCard, ReviewRequest } from '../core/domain/models';
import { ReviewApi } from '../core/ports/review-api';

/** Implementa el puerto ReviewApi contra el backend Go. */
@Injectable()
export class HttpReviewApi implements ReviewApi {
  private readonly http = inject(HttpClient);

  getDueQueue(): Promise<DueCard[]> {
    return firstValueFrom(this.http.get<DueCard[]>('/api/due'));
  }

  async submitReview(review: ReviewRequest): Promise<void> {
    await firstValueFrom(this.http.post<void>('/api/reviews', review));
  }
}
