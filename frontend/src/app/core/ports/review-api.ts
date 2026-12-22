import { InjectionToken } from '@angular/core';
import { DueCard, ReviewRequest } from '../domain/models';

/** Lo que la aplicación necesita del backend. Lo implementa infrastructure/. */
export interface ReviewApi {
  getDueQueue(): Promise<DueCard[]>;
  submitReview(review: ReviewRequest): Promise<void>;
}

export const REVIEW_API = new InjectionToken<ReviewApi>('ReviewApi');
