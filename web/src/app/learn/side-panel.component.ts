import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { IconComponent, IconName } from '../shared/icon.component';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PagePreview } from '../core/api';
import { LoadingComponent } from '../shared/loading.component';
import { RichTextComponent } from '../shared/rich-text.component';
import { clock } from './blocks/video-block.component';
import { PANEL_MIN, PanelWidth } from './panel-width';
import { LearnFacade, SidePanel } from './learn.facade';
import { DocumentPlace, SessionDocument, isOfficeDocument, panelKey } from './session-documents';
import { WebReferences } from './web-references';
import { MarkdownDocumentComponent } from './markdown-document.component';
import { AssistantPanelComponent } from './assistant-panel.component';
import { AssistantService } from '../core/assistant.service';
import { LandmarksPanelComponent } from './landmarks-panel.component';

/**
 * The video (YouTube or a file of the sources), the document or the web page opened beside the
 * text, or the list of everything the session cites. A web page shows in place when its site
 * allows it; otherwise a card offers to open it in a tab, since many sites refuse to be shown
 * inside another page. While something is shown, the arrow goes back to the list and the title
 * unrolls it over the page; Escape folds the list, then closes the panel. The Aside, the chat
 * about the step, takes the panel's place: it is never open beside the documents or the landmarks.
 */
@Component({
  selector: 'app-side-panel',
  imports: [AssistantPanelComponent, IconComponent, LandmarksPanelComponent, LoadingComponent, MarkdownDocumentComponent, NgTemplateOutlet, RichTextComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'side-panel', tabindex: '-1', '[class.floating]': "shown()?.kind === 'assistant'", '(document:keydown.escape)': 'onEscape()' },
  template: `
    <!-- The grip on the panel's edge: drag it, or use the arrows once it has the focus; a double click gives back the width of the page. -->
    <div class="panel-grip" role="separator" tabindex="0" aria-orientation="vertical"
         [attr.aria-label]="'panel.resize' | transloco" [title]="'panel.resize' | transloco"
         [attr.aria-valuenow]="width.width()" [attr.aria-valuemin]="minWidth"
         (pointerdown)="grab($event)" (pointermove)="drag($event)" (pointerup)="release($event)" (pointercancel)="release($event)"
         (dblclick)="width.reset()" (keydown.arrowleft)="nudge($event, 24)" (keydown.arrowright)="nudge($event, -24)"></div>
    @if (shown(); as panel) {
      @if (panel.kind === 'landmarks') {
        <div class="panel-bar">
          <app-icon name="pin" class="panel-bar-icon" />
          <span class="panel-title">{{ 'landmarks.title' | transloco }}</span>
          <button type="button" class="quiet" (click)="closeLandmarks()">{{ 'panel.close' | transloco }} <app-icon name="close" /></button>
        </div>
        <app-landmarks-panel />
      } @else if (panel.kind === 'assistant') {
        <!-- The Aside floats as a bubble of its own: a bar without a line, its buttons as icons. -->
        <div class="panel-bar bubble-bar">
          @if (aside.settingsShown() && aside.configured()) {
            <button type="button" class="quiet panel-back" [attr.aria-label]="'assistant.back' | transloco" [title]="'assistant.back' | transloco"
                    (click)="aside.settingsShown.set(false)"><app-icon name="arrow-left" /></button>
            <span class="panel-title">{{ 'assistant.settingsTitle' | transloco }}</span>
          } @else {
            <app-icon name="chat" class="panel-bar-icon" />
            <span class="panel-title">{{ 'assistant.title' | transloco }}</span>
            @if (aside.configured()) {
              <button type="button" class="quiet aside-gear" [attr.aria-label]="'assistant.settingsTitle' | transloco" [title]="'assistant.settingsTitle' | transloco"
                      (click)="aside.settingsShown.set(true)"><app-icon name="gear" /></button>
            }
          }
          <button type="button" class="quiet bubble-close" [attr.aria-label]="'panel.close' | transloco" [title]="'panel.close' | transloco"
                  (click)="learn.panel.set(null)"><app-icon name="close" /></button>
        </div>
        <app-assistant-panel [screen]="screen()" />
      } @else if (panel.kind === 'documents') {
        <div class="panel-bar">
          <app-icon name="document" class="panel-bar-icon" />
          <span class="panel-title">{{ 'documents.title' | transloco }}</span>
          <button type="button" class="quiet" (click)="learn.panel.set(null)">{{ 'panel.close' | transloco }} <app-icon name="close" /></button>
        </div>
        <div class="documents-list">
          <p class="documents-intro">{{ 'documents.intro' | transloco }}</p>
          <ng-container [ngTemplateOutlet]="list" />
        </div>
      } @else {
        <div class="panel-bar">
          @if (documents().length > 0) {
            <button type="button" class="quiet panel-back" [attr.aria-label]="'documents.back' | transloco" [title]="'documents.back' | transloco"
                    (click)="learn.panel.set({ kind: 'documents' })"><app-icon name="arrow-left" /></button>
            <button type="button" class="quiet panel-switch" [attr.aria-expanded]="listOpen()" [title]="'documents.switch' | transloco"
                    (click)="listOpen.set(!listOpen())">
              <app-rich-text class="panel-title" [text]="panel.label" />
              <app-icon [name]="listOpen() ? 'chevron-up' : 'chevron-down'" />
            </button>
          } @else {
            <app-rich-text class="panel-title" [text]="panel.label" />
          }
          @if (newTabUrl(); as url) {
            <a [href]="url" target="_blank" rel="noopener">{{ 'panel.newTab' | transloco }}</a>
          }
          <button type="button" class="quiet" (click)="learn.panel.set(null)">{{ 'panel.close' | transloco }} <app-icon name="close" /></button>
        </div>
        @if (listOpen()) {
          <div class="documents-dropdown" role="region" [attr.aria-label]="'documents.title' | transloco">
            <ng-container [ngTemplateOutlet]="list" />
          </div>
        }
        <div class="panel-body">
          @if (panel.kind === 'web') {
            @if (webPreview(); as preview) {
              @if (preview.embeddable && webFrameUrl(); as url) {
                <iframe class="web" [src]="url" [title]="panel.label" sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                        referrerpolicy="strict-origin-when-cross-origin" (load)="loaded()"></iframe>
              } @else {
                <div class="panel-card">
                  <app-icon name="globe" [size]="40" />
                  <strong>@if (preview.title) { {{ preview.title }} } @else { <app-rich-text [text]="panel.label" /> }</strong>
                  <span class="panel-host">{{ host(panel.url) }}</span>
                  @if (references.openedApart() === panel.url) {
                    <p>{{ 'panel.webApart' | transloco }}</p>
                    <button type="button" class="primary" (click)="openApart(panel.url)">
                      {{ 'panel.backToSite' | transloco }} <app-icon name="arrow-right" />
                    </button>
                  } @else {
                    <p>{{ (preview.reachable ? 'panel.webElsewhere' : 'panel.webUnreachable') | transloco }}</p>
                    <button type="button" class="primary" (click)="openApart(panel.url)">
                      {{ 'panel.openSite' | transloco }} <app-icon name="arrow-right" />
                    </button>
                  }
                </div>
              }
            }
          } @else if (panel.kind === 'localVideo') {
            <video class="video" [src]="localVideoUrl()" controls autoplay playsinline [title]="panel.label"
                   (loadeddata)="loaded()" (error)="loaded()"></video>
          } @else if (panel.kind === 'markdown') {
            <app-markdown-document [path]="panel.path" />
          } @else if (panel.kind === 'pdf' && noPdf() === panel.path) {
            <div class="panel-card">
              <app-icon name="document" [size]="40" />
              <strong><app-rich-text [text]="panel.label" /></strong>
              <p>{{ 'panel.officeMissing' | transloco }}</p>
              <a class="button primary" [href]="learn.fileUrl(panel.path) + '?original'" download>
                {{ 'panel.download' | transloco }} <app-icon name="arrow-right" />
              </a>
            </div>
          } @else if (frameUrl(); as url) {
            <iframe
              [class]="panel.kind"
              [src]="url"
              [title]="panel.label"
              allow="encrypted-media; picture-in-picture; fullscreen"
              referrerpolicy="strict-origin-when-cross-origin"
              (load)="loaded()"
            ></iframe>
          }
          @if (loading()) {
            <div class="panel-loading"><app-loading /></div>
          }
        </div>
      }
    }

    <ng-template #list>
      @for (document of documents(); track document.key) {
        <section class="document-entry">
          <h3 class="document-title">
            <app-icon [name]="icon(document)" />
            <span class="document-name">{{ document.title }}</span>
            <span class="document-kind">{{ kindOf(document) }}</span>
          </h3>
          <ul class="document-places">
            @for (place of document.places; track $index) {
              <li>
                <button type="button" class="document-place" [class.shown]="isShown(place)" [attr.aria-current]="isShown(place) ? 'true' : null" (click)="choose(place)">
                  @if (where(place); as at) {
                    <span class="place-where">{{ at }}</span>
                  }
                  <span class="place-label"><app-rich-text [text]="place.label || (where(place) ? '' : document.title)" /></span>
                  @if (place.screens.includes(screen())) {
                    <span class="place-here">{{ 'documents.thisStep' | transloco }}</span>
                  }
                </button>
              </li>
            }
          </ul>
        </section>
      }
    </ng-template>
  `,
})
export class SidePanelComponent {
  /** Everything the session cites. */
  readonly documents = input<SessionDocument[]>([]);
  /** The screen shown, by its index in the plan of the session. */
  readonly screen = input(0);

  protected readonly learn = inject(LearnFacade);
  protected readonly width = inject(PanelWidth);
  protected readonly minWidth = PANEL_MIN;
  protected readonly aside = inject(AssistantService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly transloco = inject(TranslocoService);
  protected readonly references = inject(WebReferences);

  /**
   * What the panel shows: what is open, and, once closed, what was, while the panel leaves
   * (animate.leave, in the session page).
   */
  protected readonly shown = linkedSignal<SidePanel | null, SidePanel | null>({
    source: this.learn.panel,
    computation: (panel, previous) => panel ?? previous?.value ?? null,
  });

  /** The list unrolled over what is shown. */
  protected readonly listOpen = signal(false);
  /** What the list marks: what is shown, else, on the list, the last thing shown. */
  private readonly shownKey = computed(() => {
    const panel = this.shown();
    const shown = panel?.kind === 'documents' || panel?.kind === 'landmarks' || panel?.kind === 'assistant' ? this.learn.lastShown() : panel;
    return shown ? panelKey(shown) : null;
  });

  /** The Word or PowerPoint document open that the server could not make into a PDF. */
  protected readonly noPdf = signal<string | null>(null);

  /** What the server learned of the web page open, once it answers. */
  protected readonly webPreview = signal<PagePreview | null>(null);

  protected readonly webFrameUrl = computed<SafeResourceUrl | null>(() => {
    const panel = this.shown();
    return panel?.kind === 'web' ? this.sanitizer.bypassSecurityTrustResourceUrl(panel.url) : null;
  });

  /**
   * The page the panel loads, without the page of a document: going to another page of the same
   * document loads nothing, so shows no wait.
   */
  private readonly pageKey = computed(() => {
    const panel = this.shown();
    switch (panel?.kind) {
      case undefined:
      case 'documents':
      case 'landmarks':
      case 'assistant':
        return null;
      case 'markdown':
        return null;
      case 'pdf':
      case 'localVideo':
        return `file:${panel.path}`;
      case 'web':
        return `web:${panel.url}`;
      case 'video':
        return `video:${panel.youtubeId}@${panel.start ?? ''}-${panel.end ?? ''}`;
    }
  });
  private readonly loadedKey = signal<string | null>(null);
  /** The document, the site or the video is on its way: a site that refuses frames has nothing to wait for. */
  protected readonly loading = computed(() => {
    const key = this.pageKey();
    if (key === null) {
      return false;
    }
    if (this.shown()?.kind === 'web') {
      const preview = this.webPreview();
      return preview === null || (preview.embeddable && this.loadedKey() !== key);
    }
    return this.loadedKey() !== key;
  });

  protected grab(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
    this.width.dragging.set(true);
  }

  protected drag(event: PointerEvent): void {
    if (this.width.dragging()) {
      this.width.set(window.innerWidth - event.clientX, this.room(event.target));
    }
  }

  protected release(event: PointerEvent): void {
    if (this.width.dragging()) {
      (event.target as HTMLElement).releasePointerCapture(event.pointerId);
      this.width.dragging.set(false);
      this.width.keep();
    }
  }

  /** The arrows widen or narrow the panel, and only that: the step stays where it is. */
  protected nudge(event: Event, by: number): void {
    event.preventDefault();
    event.stopPropagation();
    const host = (event.target as HTMLElement).parentElement;
    this.width.set((this.width.width() ?? host?.offsetWidth ?? 480) + by, this.room(event.target));
    this.width.keep();
  }

  /** The width the panel shares with the step beside it. */
  private room(grip: EventTarget | null): number | undefined {
    const panel = (grip as HTMLElement | null)?.parentElement;
    const step = panel?.parentElement?.querySelector<HTMLElement>(':scope > .session');
    return panel && step ? panel.offsetWidth + step.offsetWidth : undefined;
  }

  constructor() {
    effect(() => {
      this.shown();
      untracked(() => this.listOpen.set(false));
    });
    // A page that never says it has loaded does not hide the panel for good.
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    inject(DestroyRef).onDestroy(() => clearTimeout(giveUp));
    effect(() => {
      const key = this.pageKey();
      clearTimeout(giveUp);
      if (key !== null) {
        giveUp = setTimeout(() => this.loadedKey.set(key), LOADING_LIMIT_MS);
      }
    });
    effect(() => {
      // The web pages of the list are looked at now, so that a click knows where they open.
      for (const document of this.documents()) {
        const panel = document.places[0].panel;
        if (panel.kind === 'web') {
          void this.references.preview(panel.url);
        }
      }
    });
    effect(() => {
      // A Word or PowerPoint document comes as a PDF only when the server could make one.
      const panel = this.shown();
      untracked(() => this.noPdf.set(null));
      if (panel?.kind === 'pdf' && isOfficeDocument(panel.path)) {
        void fetch(this.learn.fileUrl(panel.path), { method: 'HEAD' }).then(
          (response) => this.markNoPdf(panel.path, response.ok),
          () => this.markNoPdf(panel.path, false),
        );
      }
    });
    effect(() => {
      const panel = this.shown();
      untracked(() => this.webPreview.set(null));
      if (panel?.kind === 'web') {
        void this.references.preview(panel.url).then((preview) => {
          if (this.shown() === panel) {
            this.webPreview.set(preview);
          }
        });
      }
    });
  }

  private markNoPdf(path: string, shown: boolean): void {
    const panel = this.shown();
    if (!shown && panel?.kind === 'pdf' && panel.path === path) {
      this.noPdf.set(path);
      this.loaded();
    }
  }

  protected loaded(): void {
    this.loadedKey.set(this.pageKey());
  }

  protected onEscape(): void {
    if (this.listOpen()) {
      this.listOpen.set(false);
    } else if (this.learn.panel()) {
      this.learn.panel.set(null);
    }
  }

  /** Closed by the learner, the landmarks no longer open by themselves in this track. */
  protected closeLandmarks(): void {
    this.learn.landmarksClosed.set(true);
    this.learn.panel.set(null);
  }

  protected choose(place: DocumentPlace): void {
    const panel = place.panel;
    if (panel.kind === 'web') {
      this.references.open(panel.label || panel.url, panel.url);
    } else {
      this.learn.panel.set(panel);
    }
    this.listOpen.set(false);
  }

  protected isShown(place: DocumentPlace): boolean {
    return panelKey(place.panel) === this.shownKey();
  }

  /** Where in the document: its page, or the moment of a video. */
  protected where(place: DocumentPlace): string {
    if (place.page !== null) {
      return this.transloco.translate('block.page', { page: place.page });
    }
    return place.start !== null ? clock(place.start) : '';
  }

  protected icon(document: SessionDocument): IconName {
    return document.kind === 'web' ? 'globe' : document.kind === 'pdf' || document.kind === 'markdown' ? 'document' : 'play';
  }

  /** The kind of file, the site of a web page, or YouTube. */
  protected kindOf(document: SessionDocument): string {
    const panel = document.places[0].panel;
    switch (panel.kind) {
      case 'web':
        return this.host(panel.url);
      case 'video':
        return 'YouTube';
      default: {
        const dot = document.title.lastIndexOf('.');
        return dot > 0 ? document.title.substring(dot + 1).toUpperCase() : '';
      }
    }
  }

  /** In the reference window; a plain tab when the browser refuses the window. */
  protected openApart(url: string): void {
    if (!this.references.openWindow(url)) {
      window.open(url, '_blank', 'noopener');
    }
  }

  protected host(url: string): string {
    try {
      return new URL(url).host.replace(/^www\./, '');
    } catch {
      return url;
    }
  }

  protected readonly newTabUrl = computed(() => {
    const panel = this.shown();
    if (!panel) {
      return null;
    }
    switch (panel.kind) {
      case 'documents':
      case 'landmarks':
      case 'assistant':
      case 'markdown':
        return null;
      case 'pdf':
        return this.learn.fileUrl(panel.path) + (panel.page ? `#page=${panel.page}` : '');
      case 'localVideo':
        return this.localVideoUrl();
      case 'web':
        return panel.url;
      case 'video':
        return `https://www.youtube.com/watch?v=${panel.youtubeId}${panel.start ? `&t=${panel.start}s` : ''}`;
    }
  });

  /** A video file, from its start and stopping at its end: a media fragment, {@code #t=start,end}. */
  protected readonly localVideoUrl = computed(() => {
    const panel = this.shown();
    if (panel?.kind !== 'localVideo') {
      return '';
    }
    const fragment = panel.start === null && panel.end === null ? '' : `#t=${panel.start ?? 0}${panel.end === null ? '' : ',' + panel.end}`;
    return this.learn.fileUrl(panel.path) + fragment;
  });

  protected readonly frameUrl = computed<SafeResourceUrl | null>(() => {
    const panel = this.shown();
    if (!panel || panel.kind === 'documents' || panel.kind === 'landmarks' || panel.kind === 'assistant' || panel.kind === 'markdown' || panel.kind === 'localVideo' || panel.kind === 'web') {
      return null;
    }
    const url = panel.kind === 'pdf'
      ? this.learn.fileUrl(panel.path) + (panel.page ? `#page=${panel.page}` : '')
      : youtubeEmbed(panel.youtubeId, panel.start, panel.end);
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });
}

/** How long the panel waits for a page before showing it anyway. */
const LOADING_LIMIT_MS = 15000;

function youtubeEmbed(id: string, start: number | null, end: number | null): string {
  const parameters = new URLSearchParams({ rel: '0' });
  if (start !== null) {
    parameters.set('start', String(start));
  }
  if (end !== null) {
    parameters.set('end', String(end));
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${parameters}`;
}
