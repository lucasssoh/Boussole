import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PlaneBlockView } from '../../core/api';
import { RichTextComponent } from '../../shared/rich-text.component';
import { drawPlane } from './plane-drawing';

let drawn = 0;

/**
 * A plane of the course, drawn by Boussole: two axes with their ticks, filled shapes, lines,
 * segments and arrows, points with their labels; what the author made stand out is in the
 * colour of the course.
 */
@Component({
  selector: 'app-plane-block',
  imports: [RichTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let drawing = picture();
    <figure class="plane">
      <svg [attr.viewBox]="'0 0 ' + drawing.width + ' ' + drawing.height" [attr.width]="drawing.width" role="img" [attr.aria-label]="plane().label || null">
        <defs>
          <clipPath [attr.id]="id + '-plot'">
            <rect [attr.x]="drawing.plot.left" [attr.y]="drawing.plot.top" [attr.width]="drawing.plot.right - drawing.plot.left" [attr.height]="drawing.plot.bottom - drawing.plot.top" />
          </clipPath>
          <marker [attr.id]="id + '-plain'" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" class="plane-head" />
          </marker>
          <marker [attr.id]="id + '-strong'" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" class="plane-head strong" />
          </marker>
          <marker [attr.id]="id + '-axis'" viewBox="0 0 10 10" refX="2" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" class="plane-axis-head" />
          </marker>
        </defs>
        @for (tick of drawing.ticksX; track $index) {
          <line class="plane-grid" [attr.x1]="tick.at" [attr.x2]="tick.at" [attr.y1]="drawing.plot.top" [attr.y2]="drawing.plot.bottom" />
        }
        @for (tick of drawing.ticksY; track $index) {
          <line class="plane-grid" [attr.x1]="drawing.plot.left" [attr.x2]="drawing.plot.right" [attr.y1]="tick.at" [attr.y2]="tick.at" />
        }
        <g [attr.clip-path]="'url(#' + id + '-plot)'">
          @for (shape of drawing.shapes; track $index) {
            <polygon class="plane-shape" [class.strong]="shape.emphasized" [attr.points]="shape.points" />
          }
          @for (line of drawing.lines; track $index) {
            <line class="plane-line" [class.strong]="line.emphasized" [attr.x1]="line.x1" [attr.y1]="line.y1" [attr.x2]="line.x2" [attr.y2]="line.y2" />
          }
        </g>
        <line class="plane-axis" [attr.x1]="drawing.plot.left" [attr.x2]="drawing.plot.right + 6" [attr.y1]="drawing.axisX" [attr.y2]="drawing.axisX" [attr.marker-end]="'url(#' + id + '-axis)'" />
        <line class="plane-axis" [attr.x1]="drawing.axisY" [attr.x2]="drawing.axisY" [attr.y1]="drawing.plot.bottom" [attr.y2]="drawing.plot.top - 6" [attr.marker-end]="'url(#' + id + '-axis)'" />
        @for (tick of drawing.ticksX; track $index) {
          <text class="plane-tick" text-anchor="middle" [attr.x]="tick.at" [attr.y]="drawing.plot.bottom + 18">{{ tick.text }}</text>
        }
        @for (tick of drawing.ticksY; track $index) {
          <text class="plane-tick" text-anchor="end" [attr.x]="drawing.plot.left - 7" [attr.y]="tick.at">{{ tick.text }}</text>
        }
        @if (drawing.xLabel; as label) {
          <text class="plane-axis-name" [attr.x]="label.x" [attr.y]="label.y" text-anchor="start">{{ label.text }}</text>
        }
        @if (drawing.yLabel; as label) {
          <text class="plane-axis-name" [attr.x]="label.x" [attr.y]="label.y" text-anchor="start">{{ label.text }}</text>
        }
        @for (segment of drawing.segments; track $index) {
          <line class="plane-segment" [class.strong]="segment.emphasized" [attr.x1]="segment.x1" [attr.y1]="segment.y1" [attr.x2]="segment.x2" [attr.y2]="segment.y2"
                [attr.marker-end]="segment.arrow ? 'url(#' + id + (segment.emphasized ? '-strong' : '-plain') + ')' : null" />
        }
        @for (shape of drawing.shapes; track $index) {
          @if (shape.label; as label) {
            <text class="plane-label" [class.strong]="shape.emphasized" [attr.x]="label.x" [attr.y]="label.y" text-anchor="middle">{{ label.text }}</text>
          }
        }
        @for (line of drawing.lines; track $index) {
          <text class="plane-label" [class.strong]="line.emphasized" [attr.x]="line.label.x" [attr.y]="line.label.y" [attr.text-anchor]="line.label.anchor">{{ line.label.text }}</text>
        }
        @for (segment of drawing.segments; track $index) {
          @if (segment.label; as label) {
            <text class="plane-label" [class.strong]="segment.emphasized" [attr.x]="label.x" [attr.y]="label.y" text-anchor="middle">{{ label.text }}</text>
          }
        }
        @for (point of drawing.points; track $index) {
          <circle class="plane-point" [class.strong]="point.emphasized" [attr.cx]="point.cx" [attr.cy]="point.cy" [attr.r]="point.emphasized ? 6.5 : 5" />
          <text class="plane-label" [class.strong]="point.emphasized" [attr.x]="point.label.x" [attr.y]="point.label.y" [attr.text-anchor]="point.label.anchor">{{ point.label.text }}</text>
        }
      </svg>
      @if (plane().label) {
        <figcaption><app-rich-text [text]="plane().label" /></figcaption>
      }
    </figure>
  `,
})
export class PlaneBlockComponent {
  readonly plane = input.required<PlaneBlockView>();
  protected readonly picture = computed(() => drawPlane(this.plane()));
  /** Clips and markers are found by ID: each plane of the page has its own. */
  protected readonly id = `plane-${++drawn}`;
}
