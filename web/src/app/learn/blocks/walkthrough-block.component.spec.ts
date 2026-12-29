import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { WalkthroughBlockView } from '../../core/api';
import { ReadingDirective } from '../reading';
import { WalkthroughBlockComponent } from './walkthrough-block.component';

const walkthrough: WalkthroughBlockView = {
  type: 'walkthrough',
  title: 'Un pivot',
  minutes: 3,
  stages: [{ title: 'Choisir', blocks: [] }, { title: 'Diviser', blocks: [] }, { title: 'Annuler', blocks: [] }],
} as unknown as WalkthroughBlockView;

@Component({
  imports: [WalkthroughBlockComponent, ReadingDirective],
  template: `
    <ng-template #blocks></ng-template>
    <div id="steps"><app-walkthrough-block [walkthrough]="walkthrough" [blocks]="blocks" /></div>
    <div id="reading" appReading><app-walkthrough-block [walkthrough]="walkthrough" [blocks]="blocks" /></div>
  `,
})
class HostComponent {
  protected readonly walkthrough = walkthrough;
}

describe('a step by step', () => {
  it('shows one stage at a time in a step, and all of them on the reading page', async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent, TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('#steps .walkthrough-stage').length).toBe(1);
    expect(page.querySelectorAll('#reading .walkthrough-stage').length).toBe(3);
    expect(page.querySelectorAll('#reading .walkthrough-nav').length).toBe(0);
  });
});
