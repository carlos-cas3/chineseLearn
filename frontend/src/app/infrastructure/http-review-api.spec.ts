import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpReviewApi } from './http-review-api';
import { DueCard, ReviewRequest } from '../core/domain/models';

describe('HttpReviewApi', () => {
  let api: HttpReviewApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), HttpReviewApi],
    });
    api = TestBed.inject(HttpReviewApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getDueQueue pide GET /api/due y devuelve las tarjetas', async () => {
    const due: DueCard[] = [
      {
        cardId: 10,
        direction: 'recognition',
        due: '2026-12-14T17:00:00Z',
        word: {
          id: 1,
          hanzi: '爱',
          pinyinToned: 'ài',
          pinyinNumeric: null,
          pos: '动',
          glossEs: null,
          glossEn: 'to love',
          audioUrl: null,
          hskLevel: 1,
          freqRank: 1,
          notes: null,
        },
      },
    ];

    const pending = api.getDueQueue();
    const request = httpMock.expectOne('/api/due');
    expect(request.request.method).toBe('GET');
    request.flush(due);

    await expect(pending).resolves.toEqual(due);
  });

  it('submitReview hace POST /api/reviews con el cuerpo exacto', async () => {
    const review: ReviewRequest = {
      clientReviewId: '11111111-1111-4111-8111-111111111111',
      cardId: 10,
      rating: 3,
      reviewedAt: '2026-12-14T18:00:00.000Z',
      durationMs: 1200,
      audioPlayed: false,
    };

    const pending = api.submitReview(review);
    const request = httpMock.expectOne('/api/reviews');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(review);
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expect(pending).resolves.toBeUndefined();
  });
});
