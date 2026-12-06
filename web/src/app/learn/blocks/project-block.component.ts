import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ProjectBlockView } from '../../core/api';
import { RichTextComponent } from '../../shared/rich-text.component';
import { IconComponent } from '../../shared/icon.component';
import { LearnFacade } from '../learn.facade';
import { projectCommand } from './project-command';

/**
 * Files to work on in the learner's own editor. Boussole opens nothing: the step shows the
 * command that copies the files into a folder of the learner's and says where it is.
 */
@Component({
  selector: 'app-project-block',
  imports: [RichTextComponent, IconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="project-card">
      <span class="project-picture"><app-icon name="folder" [size]="28" /></span>
      <div class="project-text">
        <span class="media-action">{{ 'block.project' | transloco }}</span>
        <app-rich-text class="project-label" [text]="project().label" />
        <div class="project-command">
          <code>{{ command() }}</code>
          <button type="button" class="quiet" [class.copied]="copied()" (click)="copy()">
            <app-icon [name]="copied() ? 'check' : 'copy'" [size]="16" />
            {{ (copied() ? 'block.copied' : 'block.copy') | transloco }}
          </button>
        </div>
      </div>
    </section>
  `,
})
export class ProjectBlockComponent {
  readonly project = input.required<ProjectBlockView>();
  private readonly learn = inject(LearnFacade);
  protected readonly copied = signal(false);

  protected readonly command = computed(() => {
    const session = this.learn.session();
    return projectCommand(session?.subject ?? '', this.project().folder, session?.lang ?? '', session?.languages ?? []);
  });

  protected copy(): void {
    if (!navigator.clipboard) {
      return;
    }
    void navigator.clipboard.writeText(this.command()).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }
}
