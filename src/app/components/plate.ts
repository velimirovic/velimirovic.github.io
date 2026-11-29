import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/**
 * One screenshot at a fixed aspect ratio, square-cornered and flush to the grid, with its
 * caption underneath. The image is a button: it opens the lightbox on the uncropped, larger
 * rendition.
 *
 * Images are pre-cropped to the exact ratio by tools/build-plates.mjs, so nothing is
 * cropped in CSS and no letterboxing appears. Two renditions are shipped per plate and
 * picked by `sizes`, so a two-up row does not download full-width files.
 */
@Component({
  selector: 'app-plate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      <button type="button" class="frame" (click)="open.emit()" [attr.aria-label]="'View larger: ' + alt()">
        <img
          [src]="src()"
          [srcset]="srcset()"
          [sizes]="sizes()"
          [alt]="alt()"
          [attr.loading]="priority() ? null : 'lazy'"
          [attr.fetchpriority]="priority() ? 'high' : null"
          decoding="async"
          [width]="1600"
          [height]="ratio() === '16x9' ? 900 : 1000"
        />
        <span class="badge" aria-hidden="true">⤢ View</span>
      </button>
      @if (caption()) {
        <figcaption>
          <span class="num">{{ number() }}</span>
          {{ caption() }}
        </figcaption>
      }
    </figure>
  `,
  styles: `
    :host {
      display: block;
    }

    figure {
      margin: 0;
    }

    .frame {
      position: relative;
      display: block;
      width: 100%;
      padding: 0;
      // A screenshot on an ivory ground can bleed into the page when its own background is
      // pale. The 2px cobalt keel gives every plate a definite edge.
      border: 2px solid var(--cobalt);
      background: var(--hairline);
      cursor: zoom-in;
      overflow: hidden;
    }

    img {
      width: 100%;
      height: auto;
      transition: transform 0.35s ease;
    }

    .badge {
      position: absolute;
      right: 10px;
      bottom: 10px;
      padding: 6px 9px;
      background: var(--cobalt);
      color: var(--ground);
      font-family: var(--font-display);
      font-size: 10px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      opacity: 0;
      transform: translateY(4px);
      transition:
        opacity 0.2s ease,
        transform 0.2s ease;
    }

    .frame:hover img {
      transform: scale(1.015);
    }

    .frame:hover .badge,
    .frame:focus-visible .badge {
      opacity: 1;
      transform: none;
    }

    // Touch screens have no hover, so the cue stays visible there.
    @media (hover: none) {
      .badge {
        opacity: 0.92;
        transform: none;
      }
    }

    figcaption {
      display: flex;
      gap: 10px;
      margin-top: 8px;
      font-size: 14px;
      line-height: 1.4;
      color: var(--muted);
    }

    .num {
      flex: none;
      font-family: var(--font-display);
      font-size: 11px;
      line-height: 1.75;
      color: var(--cobalt);
    }

    @media (prefers-reduced-motion: reduce) {
      img,
      .badge {
        transition: none;
      }
    }
  `,
})
export class Plate {
  /** Project folder under public/assets/projects. */
  readonly project = input.required<string>();
  /** 1-based plate index. */
  readonly index = input.required<number>();
  readonly ratio = input<'16x9' | '16x10'>('16x9');
  readonly alt = input('');
  /** Visible caption under the plate; empty hides it. */
  readonly caption = input('');
  /** Set on the lead plate so it is not lazy-loaded. */
  readonly priority = input(false);
  /**
   * How wide this plate renders, for picking a rendition. Defaults to a lead plate: the
   * viewport less the two gutters, capped at the --plate-max used by both pages.
   */
  readonly sizes = input('(max-width: 820px) calc(100vw - 40px), min(1040px, calc(100vw - 128px))');

  /** Asks the grid to open the lightbox on this plate. */
  readonly open = output<void>();

  private readonly base = computed(
    () => `assets/projects/${this.project()}/${this.index()}-${this.ratio()}`,
  );

  protected readonly number = computed(() => String(this.index()).padStart(2, '0'));
  protected readonly src = computed(() => `${this.base()}.webp`);
  protected readonly srcset = computed(() => `${this.base()}-800.webp 800w, ${this.base()}.webp 1600w`);
}
