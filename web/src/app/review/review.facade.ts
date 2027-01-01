import { Injectable, inject, signal } from '@angular/core';
import { Review } from '../core/api';
import { BoussoleApi } from '../core/boussole-api';
import { LanguageService } from '../core/language.service';

/** The review of the day, for the home page and the page of the series. */
@Injectable({ providedIn: 'root' })
export class ReviewFacade {
  private readonly api = inject(BoussoleApi);
  private readonly language = inject(LanguageService);

  readonly review = signal<Review | null>(null);

  /** {@code another}: one more series, once that of the day is done. */
  async load(another = false): Promise<Review> {
    const review = await this.api.review(this.language.current(), another);
    this.review.set(review);
    return review;
  }

  async keepTrack(subject: string, reviewed: boolean): Promise<void> {
    this.review.set(await this.api.reviewTrack(subject, reviewed, this.language.current()));
  }
}
