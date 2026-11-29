import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HeaderStrip } from '../components/header-strip';
import { SectionBand } from '../components/section-band';
import { SpecSheet } from '../components/spec-sheet';
import { PlateGrid } from '../components/plate-grid';
import { ContactForm } from '../components/contact-form';
import { Seo } from '../core/seo';
import { gmailCompose, site } from '../data/site.data';
import { indexProjects, projectTotal, thesis } from '../data/projects.data';
import { plateCounts } from '../data/plates.generated';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, HeaderStrip, SectionBand, SpecSheet, PlateGrid, ContactForm],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage {
  protected readonly site = site;
  protected readonly thesis = thesis;
  protected readonly projects = indexProjects;
  protected readonly total = projectTotal;
  /** "02–14 — More projects": the index runs from the project after the thesis to the last. */
  protected readonly indexLabel = `${indexProjects[0]?.number ?? ''}–${projectTotal} — More projects`;
  protected readonly year = new Date().getFullYear();
  protected readonly mailHref = gmailCompose(site.email);
  /** Shown as the link text, so renaming the PDF in site.data.ts is the only change needed. */
  protected readonly cvFile = site.cv.split('/').pop();

  /** The grid works out its own rows from the count. */
  protected readonly thesisPlateCount = plateCounts[thesis.id] ?? 0;

  /** Only the first three spec rows appear on the home page; the rest are on the detail page. */
  protected readonly thesisSpecs = thesis.specs.slice(0, 3);

  /** Project whose screenshot follows the pointer over the index, or null. */
  protected readonly peek = signal<string | null>(null);
  /**
   * The preview images are only put in the page once the pointer first reaches the index,
   * so a visitor who never gets that far does not download them.
   */
  protected readonly peekReady = signal(false);
  private readonly peekEl = viewChild<ElementRef<HTMLElement>>('peekEl');

  constructor() {
    inject(Seo).apply({
      title: 'Marko Velimirović — Backend / full-stack engineer',
      description: site.description(projectTotal),
    });
  }

  protected showPeek(id: string, event: PointerEvent): void {
    // Touch has no hover; the rows carry their own thumbnails there.
    if (event.pointerType !== 'mouse') return;
    this.peekReady.set(true);
    this.peek.set(id);
    this.movePeek(event);
  }

  /** Moves the preview with the pointer directly, without a change-detection pass. */
  protected movePeek(event: PointerEvent): void {
    const el = this.peekEl()?.nativeElement;
    if (!el || event.pointerType !== 'mouse') return;
    el.style.transform = `translate3d(${event.clientX + 28}px, ${event.clientY - 90}px, 0)`;
  }
}
