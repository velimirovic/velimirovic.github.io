import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Plate } from './plate';
import { Lightbox } from './lightbox';
import { fullSizes } from '../data/plates.generated';

/**
 * Decides how a given number of screenshots is laid out.
 *
 * A two-column grid leaves an orphan whenever the count is odd, so the rows are chosen up
 * front and never contain a single plate unless that is all there is. Rows hold at most
 * two: three abreast made each screenshot too small to read.
 *
 *   1 → [1]           one full plate
 *   2 → [2]           a pair
 *   3 → [1, 2]        lead plate, then a pair
 *   4 → [2, 2]        two pairs
 *   5 → [1, 2, 2]     lead plate, then two pairs
 *
 * An odd count takes a lead plate; everything else pairs off.
 */
export function plateRows(count: number): number[] {
  if (count <= 0) return [];
  if (count <= 2) return [count];

  const rows = count % 2 === 1 ? [1] : [];
  for (let rest = count - (count % 2); rest > 0; rest -= 2) rows.push(2);
  return rows;
}

interface Row {
  /** 1-based plate indexes in this row. */
  items: number[];
  ratio: '16x9' | '16x10';
}

@Component({
  selector: 'app-plate-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Plate, Lightbox],
  template: `
    <div class="grid">
      @for (row of rows(); track $index; let firstRow = $first) {
        <div class="plate-row" [style.--cols]="row.items.length">
          @for (n of row.items; track n) {
            <app-plate
              [project]="project()"
              [index]="n"
              [ratio]="row.ratio"
              [sizes]="sizesFor(row.items.length)"
              [alt]="captions()[n - 1] ?? label()"
              [caption]="captions()[n - 1] ?? ''"
              [priority]="firstRow && n === 1"
              (open)="viewing.set(n)"
            />
          }
        </div>
      }
    </div>

    <app-lightbox
      [project]="project()"
      [count]="count()"
      [captions]="captions()"
      [sizes]="sizes()"
      [label]="label()"
      [(index)]="viewing"
    />
  `,
  styles: `
    .grid {
      display: flex;
      flex-direction: column;
      gap: 28px;
      // Centred inside the content column: capped plates flush to the left gutter read as
      // an accident rather than a decision.
      max-width: var(--plate-max, 1040px);
      margin-inline: auto;
    }

    .plate-row {
      display: grid;
      grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
      gap: 20px;
      align-items: start;
    }

    @media (max-width: 820px) {
      .grid {
        gap: 22px;
      }

      .plate-row {
        grid-template-columns: minmax(0, 1fr);
        gap: 22px;
      }
    }
  `,
})
export class PlateGrid {
  /** Project folder under public/assets/projects. */
  readonly project = input.required<string>();
  readonly count = input.required<number>();
  readonly captions = input<string[]>([]);
  /** Fallback alt text when a plate has no caption. */
  readonly label = input('');

  /** Plate open in the lightbox, or null. */
  protected readonly viewing = signal<number | null>(null);

  protected readonly sizes = computed(() => fullSizes[this.project()] ?? []);

  protected readonly rows = computed<Row[]>(() => {
    const rows: Row[] = [];
    let next = 1;

    for (const size of plateRows(this.count())) {
      rows.push({
        items: Array.from({ length: size }, () => next++),
        // A full plate sits better at 16:9; a pair is roomier at 16:10.
        ratio: size === 2 ? '16x10' : '16x9',
      });
    }

    return rows;
  });

  protected sizesFor(columns: number): string {
    const track = `(min(1040px, 100vw - 128px) - ${(columns - 1) * 20}px) / ${columns}`;
    return `(max-width: 820px) calc(100vw - 40px), calc(${track})`;
  }
}
