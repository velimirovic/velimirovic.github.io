import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Full-screen viewer for a project's screenshots.
 *
 * The plates on the page are cropped to 16:9 or 16:10 and, in a two-up row, end up a few
 * hundred pixels wide — fine for a feel of the project, too small to read a UI. This opens
 * the uncropped, larger rendition instead (`<n>-full.webp`, written by build-plates.mjs).
 *
 * A native <dialog> opened with showModal(): it sits in the top layer, makes the page behind
 * it inert, traps focus and closes on Escape without any of that being rebuilt here.
 *
 *   ← / →          previous / next
 *   click, Z       zoom to actual size and pan by scrolling (or dragging)
 *   swipe          previous / next on a phone, when not zoomed
 */
@Component({
  selector: 'app-lightbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="lb"
      [attr.aria-label]="label() + ' — screenshots'"
      (close)="index.set(null)"
      (keydown)="onKey($event)"
    >
      @if (index(); as i) {
        <div class="lb__bar">
          <span class="lb__count">{{ pad(i) }} / {{ pad(count()) }}</span>
          <span class="lb__title">{{ label() }}</span>
          <span class="lb__tools">
            <button type="button" class="lb__btn" (click)="toggleZoom()" [attr.aria-pressed]="zoomed()">
              {{ zoomed() ? 'Fit' : 'Zoom' }}
            </button>
            <a class="lb__btn" [href]="src()" target="_blank" rel="noopener">Open ↗</a>
            <button type="button" class="lb__btn lb__btn--close" (click)="close()" aria-label="Close">
              Close ✕
            </button>
          </span>
        </div>

        <div
          #stage
          class="lb__stage"
          [class.lb__stage--zoomed]="zoomed()"
          (pointerdown)="onPointerDown($event)"
          (pointermove)="onPointerMove($event)"
          (pointerup)="onPointerUp($event)"
          (pointercancel)="drag = null"
        >
          <img
            class="lb__img"
            [src]="src()"
            [alt]="caption()"
            [attr.width]="size()[0]"
            [attr.height]="size()[1]"
            [style.width.px]="zoomed() ? size()[0] : null"
            draggable="false"
          />
        </div>

        <div class="lb__foot">
          <button type="button" class="lb__nav" (click)="step(-1)" [disabled]="count() < 2" aria-label="Previous screenshot">
            ←
          </button>
          <p class="lb__caption" aria-live="polite">{{ caption() }}</p>
          <button type="button" class="lb__nav" (click)="step(1)" [disabled]="count() < 2" aria-label="Next screenshot">
            →
          </button>
        </div>
      }
    </dialog>
  `,
  styles: `
    .lb {
      // The dialog fills the viewport; its own box is the dark ground.
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100dvh;
      max-width: none;
      max-height: none;
      margin: 0;
      padding: 0;
      border: 0;
      background: #111110;
      color: var(--ground);
      overflow: hidden;

      &[open] {
        display: grid;
        grid-template-rows: auto minmax(0, 1fr) auto;
      }

      &::backdrop {
        background: #111110;
      }
    }

    .lb__bar,
    .lb__foot {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 14px var(--gutter);
      font-family: var(--font-display);
      font-size: 11px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .lb__bar {
      border-bottom: 1px solid #2c2b28;
    }

    .lb__count {
      color: #8b97ff;
      white-space: nowrap;
    }

    .lb__title {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .lb__tools {
      display: flex;
      gap: 8px;
    }

    .lb__btn {
      padding: 8px 12px;
      border: 1px solid #4a4843;
      background: transparent;
      color: var(--ground);
      font: inherit;
      text-transform: inherit;
      cursor: pointer;
      white-space: nowrap;

      &:hover {
        border-color: var(--ground);
        color: var(--ground);
      }
    }

    a.lb__btn {
      border-bottom: 1px solid #4a4843;
    }

    .lb__btn--close {
      background: var(--ground);
      color: #111110;
      border-color: var(--ground);

      &:hover {
        color: #111110;
      }
    }

    // At fit size the image is pinned to the stage and letterboxed by object-fit, which is
    // the only reliable way to bound it by height as well as width inside a grid row.
    .lb__stage {
      position: relative;
      overflow: hidden;
      cursor: zoom-in;
      touch-action: pan-y pinch-zoom;
      user-select: none;
    }

    .lb__img {
      position: absolute;
      top: 16px;
      left: var(--gutter);
      width: calc(100% - 2 * var(--gutter));
      height: calc(100% - 32px);
      max-width: none;
      object-fit: contain;
    }

    // Zoomed, it is shown at its own pixel size and the stage scrolls.
    .lb__stage--zoomed {
      overflow: auto;
      cursor: grab;
      touch-action: auto;

      .lb__img {
        position: static;
        height: auto;
        margin: 0 auto;
      }
    }

    .lb__foot {
      border-top: 1px solid #2c2b28;
    }

    .lb__caption {
      flex: 1;
      text-align: center;
      font-family: var(--font-body);
      font-size: 15px;
      letter-spacing: 0;
      text-transform: none;
      line-height: 1.4;
    }

    .lb__nav {
      width: 52px;
      height: 44px;
      border: 1px solid #4a4843;
      background: transparent;
      color: var(--ground);
      font-size: 20px;
      cursor: pointer;

      &:hover:not(:disabled) {
        background: var(--cobalt);
        border-color: var(--cobalt);
      }

      &:disabled {
        opacity: 0.3;
        cursor: default;
      }
    }

    @media (max-width: 820px) {
      .lb__title,
      a.lb__btn {
        display: none;
      }

      .lb__img {
        top: 8px;
        left: 8px;
        width: calc(100% - 16px);
        height: calc(100% - 16px);
      }

      .lb__caption {
        font-size: 14px;
      }
    }
  `,
})
export class Lightbox {
  /** Project folder under public/assets/projects. */
  readonly project = input.required<string>();
  readonly count = input.required<number>();
  readonly captions = input<string[]>([]);
  /** Pixel size of each full rendition, in plate order. */
  readonly sizes = input<[number, number][]>([]);
  readonly label = input('');
  /** 1-based plate being shown, or null when closed. Two-way bound by the grid. */
  readonly index = model<number | null>(null);

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly zoomed = signal(false);

  protected readonly src = computed(
    () => `assets/projects/${this.project()}/${this.index() ?? 1}-full.webp`,
  );
  protected readonly size = computed<[number, number]>(
    () => this.sizes()[(this.index() ?? 1) - 1] ?? [1600, 900],
  );
  protected readonly caption = computed(
    () => this.captions()[(this.index() ?? 1) - 1] ?? this.label(),
  );

  /** Pointer state for swipe (not zoomed) and drag-to-pan (zoomed). */
  protected drag: { x: number; y: number; left: number; top: number; moved: boolean } | null =
    null;

  constructor() {
    // Open and close the native dialog from the index, and keep the page from scrolling
    // underneath while it is up.
    effect(() => {
      const dialog = this.dialog()?.nativeElement;
      const i = this.index();
      if (!this.browser || !dialog) return;

      if (i !== null && !dialog.open) {
        dialog.showModal();
        document.documentElement.style.overflow = 'hidden';
      } else if (i === null && dialog.open) {
        dialog.close();
      }
      if (i === null) {
        document.documentElement.style.overflow = '';
        this.zoomed.set(false);
      }
    });

    // Warm the neighbours so stepping through does not wait on the network.
    effect(() => {
      const i = this.index();
      if (!this.browser || i === null || this.count() < 2) return;
      for (const n of [i - 1, i + 1]) {
        const wrapped = ((n - 1 + this.count()) % this.count()) + 1;
        const img = new Image();
        img.src = `assets/projects/${this.project()}/${wrapped}-full.webp`;
      }
    });
  }

  protected pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  protected close(): void {
    this.index.set(null);
  }

  protected step(delta: number): void {
    const i = this.index();
    if (i === null) return;
    const n = this.count();
    this.zoomed.set(false);
    this.index.set(((i - 1 + delta + n) % n) + 1);
  }

  protected toggleZoom(at?: { x: number; y: number }): void {
    const zoomed = !this.zoomed();
    this.zoomed.set(zoomed);
    if (!zoomed) return;

    // Centre the zoomed view on the point that was clicked, or the middle.
    const stage = this.stage()?.nativeElement;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const fx = at ? (at.x - rect.left) / rect.width : 0.5;
    const fy = at ? (at.y - rect.top) / rect.height : 0.5;
    requestAnimationFrame(() => {
      stage.scrollLeft = fx * stage.scrollWidth - stage.clientWidth / 2;
      stage.scrollTop = fy * stage.scrollHeight - stage.clientHeight / 2;
    });
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.step(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.step(1);
    } else if (event.key === 'z' || event.key === 'Z') {
      this.toggleZoom();
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    const stage = this.stage()?.nativeElement;
    if (!stage || event.button !== 0) return;
    this.drag = {
      x: event.clientX,
      y: event.clientY,
      left: stage.scrollLeft,
      top: stage.scrollTop,
      moved: false,
    };
    if (this.zoomed() && event.pointerType === 'mouse') stage.setPointerCapture(event.pointerId);
  }

  protected onPointerMove(event: PointerEvent): void {
    const stage = this.stage()?.nativeElement;
    if (!this.drag || !stage) return;
    const dx = event.clientX - this.drag.x;
    const dy = event.clientY - this.drag.y;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) this.drag.moved = true;

    // Mouse drag pans a zoomed image; touch scrolls natively.
    if (this.zoomed() && event.pointerType === 'mouse') {
      stage.scrollLeft = this.drag.left - dx;
      stage.scrollTop = this.drag.top - dy;
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    const drag = this.drag;
    this.drag = null;
    if (!drag) return;

    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;

    // A horizontal swipe steps through, but only at fit size — zoomed, it is a pan.
    if (!this.zoomed() && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      this.step(dx < 0 ? 1 : -1);
      return;
    }
    if (!drag.moved) this.toggleZoom({ x: event.clientX, y: event.clientY });
  }
}
