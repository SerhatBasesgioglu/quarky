import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import {
  Concept,
  ConceptStage,
  StagePrerequisites,
} from '@models/concept.model';
import { ConceptsApiService } from './concepts-api.service';
import { ConceptGraphComponent } from './concept-graph.component';
import {
  LearnerProgressService,
  LearnerProgressStatus,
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
  selectedStageId: number | null = null;
  stagePrerequisites: StagePrerequisites | null = null;
  progressById: Record<number, LearnerProgressStatus> = {};
  graphViewMode: 'full' | 'journey' | 'direct' = 'full';
  unrelatedVisibilityMode: 'dim' | 'hide' = 'dim';
  conceptSearchQuery = '';
  errorMessage = '';

  get selectedConceptId(): number | null {
    return this.selectedConcept?.id ?? null;
  }

  get selectedStage(): ConceptStage | null {
    return this.selectedConcept?.stages.find(stage => stage.id === this.selectedStageId) ?? null;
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
          this.selectLocalConcept(selectedConceptId, this.selectedStageId);
        } else {
          this.selectedConcept = null;
          this.selectedStageId = null;
          this.stagePrerequisites = null;
          this.conceptSearchQuery = '';
        }

        return;
      }

      this.loadConcepts(selectedConceptId);
    });
  }

  getSelectedStageStatus(): LearnerProgressStatus {
    return this.selectedStage ? this.learnerProgress.getStageStatus(this.selectedStage.id) : 'not_started';
  }

  getStageStatus(stageId: number): LearnerProgressStatus {
    return this.learnerProgress.getStageStatus(stageId);
  }

  getConceptStatus(conceptId: number): LearnerProgressStatus {
    return this.progressById[conceptId] ?? 'not_started';
  }

  openConcept(conceptId: number) {
    void this.router.navigate(['/learn', conceptId]);
  }

  clearFocusedConcept() {
    this.conceptSearchQuery = '';
    void this.router.navigate(['/learn']);
  }

  selectStage(stageId: number) {
    this.selectedStageId = stageId;
    this.loadStagePrerequisites(stageId);
    this.errorMessage = '';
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

    return this.concepts.filter(concept => concept.name.toLowerCase().includes(query)).slice(0, 8);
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

  markSelectedStage(status: LearnerProgressStatus) {
    if (!this.selectedStage) {
      return;
    }

    if (status === 'done' && !this.canCompleteStage(this.selectedStage)) {
      this.errorMessage = 'Finish every dependency stage first before marking this stage done.';
      return;
    }

    this.learnerProgress.setStageStatus(this.selectedStage.id, status);
    this.refreshProgressSnapshot();
    this.errorMessage = '';
  }

  resetSelectedStage() {
    if (!this.selectedStage) {
      return;
    }

    this.learnerProgress.clearStageStatus(this.selectedStage.id);
    this.refreshProgressSnapshot();
    this.errorMessage = '';
  }

  canCompleteStage(stage: ConceptStage | null = this.selectedStage): boolean {
    if (!stage) {
      return false;
    }

    return stage.dependencies.every(dependency => this.getStageStatus(dependency.id) === 'done');
  }

  getReadyStages(): ConceptStage[] {
    if (!this.selectedConcept) {
      return [];
    }

    return this.selectedConcept.stages.filter(
      stage => this.getStageStatus(stage.id) !== 'done' && this.canCompleteStage(stage),
    );
  }

  getBlockedStages(): ConceptStage[] {
    if (!this.selectedConcept) {
      return [];
    }

    return this.selectedConcept.stages.filter(
      stage => this.getStageStatus(stage.id) !== 'done' && !this.canCompleteStage(stage),
    );
  }

  getDoneStages(): ConceptStage[] {
    if (!this.selectedConcept) {
      return [];
    }

    return this.selectedConcept.stages.filter(stage => this.getStageStatus(stage.id) === 'done');
  }

  getCompletedPrerequisiteCount(): number {
    if (!this.stagePrerequisites) {
      return 0;
    }

    return this.stagePrerequisites.orderedPrerequisites.filter(
      dependency => this.getStageStatus(dependency.id) === 'done',
    ).length;
  }

  getRemainingPrerequisiteCount(): number {
    if (!this.stagePrerequisites) {
      return 0;
    }

    return this.stagePrerequisites.orderedPrerequisites.length - this.getCompletedPrerequisiteCount();
  }

  getStatusLabel(status: LearnerProgressStatus): string {
    switch (status) {
      case 'done':
        return 'Done';
      case 'in_progress':
        return 'In progress';
      default:
        return 'Not started';
    }
  }

  getStatusClasses(status: LearnerProgressStatus): string {
    switch (status) {
      case 'done':
        return 'bg-emerald-100 text-emerald-700';
      case 'in_progress':
        return 'bg-amber-100 text-amber-700';
      default:
        return 'bg-slate-200 text-slate-600';
    }
  }

  trackStage(_: number, stage: ConceptStage): number {
    return stage.id;
  }

  private loadConcepts(selectedConceptId: number | null) {
    this.conceptsApi.getConcepts().subscribe({
      next: concepts => {
        this.concepts = concepts;
        this.refreshProgressSnapshot();

        if (selectedConceptId) {
          this.selectLocalConcept(selectedConceptId, this.selectedStageId);
          return;
        }

        this.selectedConcept = null;
        this.selectedStageId = null;
        this.stagePrerequisites = null;
        this.conceptSearchQuery = '';
      },
      error: () => {
        this.errorMessage = 'Could not load concepts.';
      },
    });
  }

  private loadStagePrerequisites(stageId: number) {
    this.conceptsApi.getStagePrerequisites(stageId).subscribe({
      next: prerequisites => {
        this.stagePrerequisites = prerequisites;
      },
      error: () => {
        this.stagePrerequisites = null;
        this.errorMessage = 'Could not compute stage prerequisites.';
      },
    });
  }

  private selectLocalConcept(conceptId: number, preferredStageId: number | null) {
    this.selectedConcept = this.concepts.find(candidate => candidate.id === conceptId) ?? null;
    this.conceptSearchQuery = this.selectedConcept?.name ?? this.conceptSearchQuery;

    if (!this.selectedConcept) {
      this.selectedStageId = null;
      this.stagePrerequisites = null;
      return;
    }

    const nextStageId = this.resolvePreferredStageId(this.selectedConcept, preferredStageId);
    this.selectedStageId = nextStageId;

    if (nextStageId !== null) {
      this.loadStagePrerequisites(nextStageId);
      return;
    }

    this.stagePrerequisites = null;
  }

  private resolvePreferredStageId(concept: Concept, preferredStageId: number | null): number | null {
    if (preferredStageId && concept.stages.some(stage => stage.id === preferredStageId)) {
      return preferredStageId;
    }

    const readyStage = concept.stages
      .filter(stage => this.getStageStatus(stage.id) !== 'done' && this.canCompleteStage(stage))
      .sort((left, right) => left.name.localeCompare(right.name))[0];
    if (readyStage) {
      return readyStage.id;
    }

    const inProgressStage = concept.stages.find(stage => this.getStageStatus(stage.id) === 'in_progress');
    if (inProgressStage) {
      return inProgressStage.id;
    }

    const notDoneStage = concept.stages.find(stage => this.getStageStatus(stage.id) !== 'done');
    if (notDoneStage) {
      return notDoneStage.id;
    }

    return concept.stages[0]?.id ?? null;
  }

  private refreshProgressSnapshot() {
    this.progressById = this.concepts.reduce<Record<number, LearnerProgressStatus>>((snapshot, concept) => {
      const stageStatuses = concept.stages.map(stage => this.learnerProgress.getStageStatus(stage.id));
      snapshot[concept.id] = this.getDerivedConceptStatus(stageStatuses);
      return snapshot;
    }, {});
  }

  private getDerivedConceptStatus(stageStatuses: LearnerProgressStatus[]): LearnerProgressStatus {
    if (!stageStatuses.length) {
      return 'not_started';
    }

    if (stageStatuses.every(status => status === 'done')) {
      return 'done';
    }

    if (stageStatuses.some(status => status === 'done' || status === 'in_progress')) {
      return 'in_progress';
    }

    return 'not_started';
  }
}
