import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { HeaderStrip } from '../components/header-strip';
import { SpecSheet } from '../components/spec-sheet';
import { PlateGrid } from '../components/plate-grid';
import { Seo } from '../core/seo';
import { projectTotal, projects } from '../data/projects.data';
import { plateCounts } from '../data/plates.generated';

@Component({
  selector: 'app-project',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, HeaderStrip, SpecSheet, PlateGrid],
  templateUrl: './project.html',
  styleUrl: './project.scss',
  host: {
    '(document:keydown)': 'onKey($event)',
  },
})
export class ProjectPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly seo = inject(Seo);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly projects = projects;
  protected readonly total = projectTotal;

  /**
   * Read from the param stream, not the snapshot.
   *
   * Angular reuses this component when only the route parameter changes, so a snapshot read
   * in the constructor never runs again — the prev/next links would change the URL while the
   * page kept showing the previous project. The snapshot is still the initial value so that
   * prerendering has the right id on the very first pass.
   */
  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly project = computed(() => projects.find((p) => p.id === this.id()) ?? null);

  /** The grid works out its own rows from the count. */
  protected readonly plateCount = computed(() => {
    const project = this.project();
    return project ? (plateCounts[project.id] ?? 0) : 0;
  });

  private readonly index = computed(() => projects.findIndex((p) => p.id === this.id()));

  // Both ends wrap, so every project has an arrow in each direction.
  protected readonly prev = computed(() => {
    const i = this.index();
    return i < 0 ? null : projects[(i - 1 + projects.length) % projects.length]!;
  });

  protected readonly next = computed(() => {
    const i = this.index();
    return i < 0 ? null : projects[(i + 1) % projects.length]!;
  });

  constructor() {
    effect(() => {
      const project = this.project();
      if (!project) return;

      this.seo.apply({
        title: `${project.titleLines.join(' ')} — ${project.tag} — Marko Velimirović`,
        description: project.lead,
        path: `projects/${project.id}`,
        image: `assets/projects/${project.id}/og.jpg`,
      });
    });

    // On a narrow screen the project strip scrolls sideways; keep the current one in view.
    // On the first load the web fonts may not be in yet and the strip measures narrower than
    // it ends up, so it is measured again once they are.
    afterRenderEffect(() => {
      this.project();
      this.centreStrip();
      void document.fonts?.ready.then(() => this.centreStrip());
    });
  }

  private centreStrip(): void {
    const list = this.host.nativeElement.querySelector<HTMLElement>('.jump__list');
    const on = list?.querySelector<HTMLElement>('.jump__item--on');
    if (!list || !on || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = on.offsetLeft - (list.clientWidth - on.offsetWidth) / 2;
  }

  /**
   * ← and → step between projects. Ignored while the lightbox is open (it uses the same keys
   * for screenshots), while typing, and with a modifier held so browser shortcuts still work.
   */
  protected onKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;

    const to = event.key === 'ArrowLeft' ? this.prev() : this.next();
    if (!to) return;
    event.preventDefault();
    void this.router.navigate(['/projects', to.id]);
  }
}
