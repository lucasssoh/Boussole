import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { BlockView } from '../../core/api';
import { FillGaps } from '../question/fill-gaps';
import { ExerciseBlockComponent } from '../question/exercise-block.component';
import { McqBlockComponent } from '../question/mcq-block.component';
import { RichTextComponent } from '../../shared/rich-text.component';
import { IconComponent } from '../../shared/icon.component';
import { AlgorithmBlockComponent } from './algorithm-block.component';
import { GraphBlockComponent } from './graph-block.component';
import { PlaneBlockComponent } from './plane-block.component';
import { LinkBlockComponent } from './link-block.component';
import { PinButtonComponent } from './pin-button.component';
import { PdfBlockComponent } from './pdf-block.component';
import { ProjectBlockComponent } from './project-block.component';
import { ProseBlockComponent } from './prose-block.component';
import { VideoBlockComponent } from './video-block.component';
import { WalkthroughBlockComponent } from './walkthrough-block.component';
import { shownMinutes } from '../step-time';

/**
 * Shows a list of blocks, each with the component of its type. The switch mirrors the sealed
 * Block of boussole-format: a new block type is one more case here. Blocks that only hold other
 * blocks (example, landmark, recall, callout) are drawn here, around a nested list; a walkthrough
 * gets the nested list as a template, for the stage it shows. An example shows its time beside its
 * title, as a question does. An example, a
 * graph, a plane or an algorithm has a button that keeps it in view beside the steps of the track.
 */
@Component({
  selector: 'app-block-list',
  imports: [ProseBlockComponent, WalkthroughBlockComponent, VideoBlockComponent, PdfBlockComponent, LinkBlockComponent, ProjectBlockComponent, GraphBlockComponent, PlaneBlockComponent, AlgorithmBlockComponent, PinButtonComponent, McqBlockComponent, ExerciseBlockComponent, RichTextComponent, IconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (block of blocks(); track $index) {
      @switch (block.type) {
        @case ('prose') {
          <app-prose-block [markdown]="block.markdown" [fill]="fill()" />
        }
        @case ('example') {
          <section class="frame example pinnable">
            <app-pin-button [title]="block.label || ('block.example' | transloco)" [blocks]="block.blocks" />
            <h4 class="frame-title named"><span class="frame-kind">{{ 'block.example' | transloco }}</span>@if (block.label) { <app-rich-text class="frame-label" [text]="block.label" />}<span class="tag frame-time">{{ 'question.minutes' | transloco: { minutes: shown(block.minutes) } }}</span></h4>
            <app-block-list [blocks]="block.blocks" />
          </section>
        }
        @case ('landmark') {
          <section class="frame landmark">
            <h4 class="frame-title named"><span class="frame-kind"><app-icon name="pin" [size]="14" /> {{ 'block.landmark' | transloco }}</span> <app-rich-text class="frame-label" [text]="block.title" /></h4>
            <app-block-list [blocks]="block.blocks" />
            <p class="landmark-note">{{ 'landmarks.inView' | transloco }}</p>
          </section>
        }
        @case ('walkthrough') {
          <app-walkthrough-block [walkthrough]="block" [blocks]="stageBlocks" />
        }
        @case ('recall') {
          <aside class="frame recall">
            <h4 class="frame-title"><app-icon name="replay" [size]="16" /> {{ 'block.recall' | transloco }}</h4>
            <app-block-list [blocks]="block.blocks" />
          </aside>
        }
        @case ('callout') {
          <aside class="frame callout" [class]="block.kind">
            <h4 class="frame-title">@if (block.kind === 'warning') { <app-icon name="warning" [size]="16" /> }{{ 'block.' + block.kind | transloco }}</h4>
            <app-block-list [blocks]="block.blocks" />
          </aside>
        }
        @case ('video') {
          <app-video-block [video]="block" />
        }
        @case ('pdf') {
          <app-pdf-block [pdf]="block" />
        }
        @case ('link') {
          <app-link-block [link]="block" />
        }
        @case ('project') {
          <app-project-block [project]="block" />
        }
        @case ('graph') {
          <div class="pinnable">
            <app-pin-button [title]="block.label || ('landmarks.figure' | transloco)" [blocks]="[block]" />
            <app-graph-block [graph]="block" />
          </div>
        }
        @case ('plane') {
          <div class="pinnable">
            <app-pin-button [title]="block.label || ('landmarks.figure' | transloco)" [blocks]="[block]" />
            <app-plane-block [plane]="block" />
          </div>
        }
        @case ('algorithm') {
          <div class="pinnable">
            <app-pin-button [title]="block.label || ('block.algorithm' | transloco)" [blocks]="[block]" />
            <app-algorithm-block [algorithm]="block" />
          </div>
        }
        @case ('mcq') {
          <app-mcq-block [mcq]="block" />
        }
        @case ('exercise') {
          <app-exercise-block [exercise]="block" />
        }
        @case ('missingRef') {
          <p class="frame warning">{{ 'block.missingRef' | transloco: { id: block.id } }}</p>
        }
      }
    }
    <ng-template #stageBlocks let-blocks><app-block-list [blocks]="blocks" [fill]="fill()" /></ng-template>
  `,
})
export class BlockListComponent {
  readonly blocks = input.required<BlockView[]>();
  /** The gaps of the fill exercise whose statement these blocks are, if any. */
  readonly fill = input<FillGaps | null>(null);
  protected readonly shown = shownMinutes;
}
