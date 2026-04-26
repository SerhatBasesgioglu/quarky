import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { Concept, ConceptPrerequisites } from '@models/concept.model';
import { ConceptsApiService } from './concepts-api.service';
import { ConceptGraphComponent } from './concept-graph.component';
import {
  LearnerConceptStatus,
  LearnerProgressService,
} from './learner-progress.service';

@Component({
  selector: 'app-learner-concepts',
  imports: [CommonModule, FormsModule, ButtonModule, ConceptGraphComponent],
  templateUrl: './learner-concepts.component.html',
  styleUrl: './learner-concepts.component.css',
})
export class LearnerConceptsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly conceptsApi = inject(ConceptsApiService);
  private readonly learnerProgress = inject(LearnerProgressService);

  @ViewChild('graphWorkspace') private graphWorkspace?: ElementRef<HTMLDivElement>;

  concepts: Concept[] = [];
  selectedConcept: Concept | null = null;
  prerequisites: ConceptPrerequisites | null = null;
  progressById: Record<number, LearnerConceptStatus> = {};
  graphViewMode: 'full' | 'journey' | 'direct' = 'full';
  unrelatedVisibilityMode: 'dim' | 'hide' = 'dim';
  conceptSearchQuery = '';
  errorMessage = '';

  get selectedConceptId(): number | null {
    return this.selectedConcept?.id ?? null;
  }

  get isGraphFullscreen(): boolean {
    return document.fullscreenElement === this.graphWorkspace?.nativeElement;
  }

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const conceptId = Number(params.get('id'));
      const selectedConceptId = Number.isNaN(conceptId) ? null : conceptId;

      if (this.concepts.length) {
        if (selectedConceptId) {
          this.selectLocalConcept(selectedConceptId);
          this.loadPrerequisites(selectedConceptId);
        } else {
          this.selectedConcept = null;
          this.prerequisites = null;
          this.conceptSearchQuery = '';
        }

        return;
      }

      this.loadConcepts(selectedConceptId);
    });
  }

  getSelectedConceptStatus(): LearnerConceptStatus {
    if (!this.selectedConcept) {
      return 'not_started';
    }

    return this.learnerProgress.getStatus(this.selectedConcept.id);
  }

  getConceptStatus(conceptId: number): LearnerConceptStatus {
    return this.learnerProgress.getStatus(conceptId);
  }

  openConcept(conceptId: number) {
    void this.router.navigate(['/learn', conceptId]);
  }

  clearFocusedConcept() {
    this.conceptSearchQuery = '';
    void this.router.navigate(['/learn']);
  }

  setGraphViewMode(viewMode: 'full' | 'journey' | 'direct') {
    this.graphViewMode = viewMode;
  }

  setUnrelatedVisibilityMode(mode: 'dim' | 'hide') {
    this.unrelatedVisibilityMode = mode;
  }

  submitConceptSearch() {
    const query = this.conceptSearchQuery.trim().toLowerCase();
    if (!query) {
      return;
    }

    const exactMatch = this.concepts.find(concept => concept.name.toLowerCase() === query);
    if (exactMatch) {
      this.openConcept(exactMatch.id);
      return;
    }

    const partialMatch = this.concepts.find(concept => concept.name.toLowerCase().includes(query));
    if (partialMatch) {
      this.openConcept(partialMatch.id);
    }
  }

  getSearchSuggestions(): Concept[] {
    const query = this.conceptSearchQuery.trim().toLowerCase();
    if (!query) {
      return this.concepts.slice(0, 8);
    }

    return this.concepts
      .filter(concept => concept.name.toLowerCase().includes(query))
      .slice(0, 8);
  }

  async toggleGraphFullscreen() {
    const graphWorkspace = this.graphWorkspace?.nativeElement;
    if (!graphWorkspace) {
      return;
    }

    if (document.fullscreenElement === graphWorkspace) {
      await document.exitFullscreen();
      return;
    }

    await graphWorkspace.requestFullscreen();
  }

  markSelectedConcept(status: LearnerConceptStatus) {
    if (!this.selectedConcept) {
      return;
    }

    if (status === 'done' && !this.canCompleteSelectedConcept()) {
      this.errorMessage = 'Finish every prerequisite first before marking this concept done.';
      return;
    }

    this.learnerProgress.setStatus(this.selectedConcept.id, status);
    this.refreshProgressSnapshot();
    this.errorMessage = '';
  }

  resetSelectedConcept() {
    if (!this.selectedConcept) {
      return;
    }

    this.learnerProgress.clearStatus(this.selectedConcept.id);
    this.refreshProgressSnapshot();
    this.errorMessage = '';
  }

  canCompleteSelectedConcept(): boolean {
    return this.getRemainingPrerequisiteCount() === 0;
  }

  getCompletedPrerequisiteCount(): number {
    if (!this.prerequisites) {
      return 0;
    }

    return this.prerequisites.orderedPrerequisites.filter(
      dependency => this.getConceptStatus(dependency.id) === 'done',
    ).length;
  }

  getRemainingPrerequisiteCount(): number {
    if (!this.prerequisites) {
      return 0;
    }

    return this.prerequisites.orderedPrerequisites.length - this.getCompletedPrerequisiteCount();
  }

  getStatusLabel(status: LearnerConceptStatus): string {
    switch (status) {
      case 'done':
        return 'Done';
      case 'in_progress':
        return 'In progress';
      default:
        return 'Not started';
    }
  }

  getStatusClasses(status: LearnerConceptStatus): string {
    switch (status) {
      case 'done':
        return 'bg-emerald-100 text-emerald-700';
      case 'in_progress':
        return 'bg-amber-100 text-amber-700';
      default:
        return 'bg-slate-200 text-slate-600';
    }
  }
  private loadConcepts(selectedConceptId: number | null) {
    this.conceptsApi.getConcepts().subscribe({
      next: concepts => {
        this.concepts = concepts;
        this.refreshProgressSnapshot();

        if (selectedConceptId) {
          this.selectLocalConcept(selectedConceptId);
          this.loadPrerequisites(selectedConceptId);
          return;
        }

        this.selectedConcept = null;
        this.prerequisites = null;
        this.conceptSearchQuery = '';
      },
      error: () => {
        this.errorMessage = 'Could not load concepts.';
      },
    });
  }

  private loadPrerequisites(conceptId: number) {
    this.conceptsApi.getPrerequisites(conceptId).subscribe({
      next: prerequisites => {
        this.prerequisites = prerequisites;
      },
      error: () => {
        this.prerequisites = null;
        this.errorMessage = 'Could not compute prerequisites.';
      },
    });
  }

  private selectLocalConcept(conceptId: number) {
    this.selectedConcept = this.concepts.find(candidate => candidate.id === conceptId) || null;
    this.conceptSearchQuery = this.selectedConcept?.name ?? this.conceptSearchQuery;
  }

  private refreshProgressSnapshot() {
    this.progressById = this.concepts.reduce<Record<number, LearnerConceptStatus>>((snapshot, concept) => {
      snapshot[concept.id] = this.learnerProgress.getStatus(concept.id);
      return snapshot;
    }, {});
  }
}
