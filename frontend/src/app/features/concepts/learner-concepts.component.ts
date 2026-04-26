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

  stages: ConceptStage[] = [];
  selectedStageId: number | null = null;
  selectedConcept: Concept | null = null;
  stagePrerequisites: StagePrerequisites | null = null;
  progressByStageId: Record<number, LearnerProgressStatus> = {};
  graphViewMode: 'full' | 'journey' | 'direct' = 'full';
  conceptSearchQuery = '';
  errorMessage = '';

  get selectedStage(): ConceptStage | null {
    return this.stages.find(stage => stage.id === this.selectedStageId) ?? null;
  }

  get isGraphFullscreen(): boolean {
    return document.fullscreenElement === this.graphWorkspace?.nativeElement;
  }

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const stageId = Number(params.get('id'));
      const selectedStageId = Number.isNaN(stageId) ? null : stageId;

      if (this.stages.length) {
        if (selectedStageId) {
          this.selectLocalStage(selectedStageId);
        } else {
          this.selectedStageId = null;
          this.selectedConcept = null;
          this.stagePrerequisites = null;
          this.conceptSearchQuery = '';
        }

        return;
      }

      this.loadStages(selectedStageId);
    });
  }

  getSelectedStageStatus(): LearnerProgressStatus {
    return this.selectedStage ? this.learnerProgress.getStageStatus(this.selectedStage.id) : 'not_started';
  }

  getStageStatus(stageId: number): LearnerProgressStatus {
    return this.learnerProgress.getStageStatus(stageId);
  }

  getConceptStatus(conceptId: number): LearnerProgressStatus {
    return this.progressByStageId[conceptId] ?? 'not_started';
  }

  openStage(stageId: number) {
    this.selectLocalStage(stageId);
    const stage = this.stages.find(s => s.id === stageId);
    this.conceptSearchQuery = stage?.name ?? '';
  }

  clearFocusedConcept() {
    this.selectedStageId = null;
    this.selectedConcept = null;
    this.stagePrerequisites = null;
    this.conceptSearchQuery = '';
  }

  selectStage(stageId: number) {
    this.selectedStageId = stageId;
    this.loadStagePrerequisites(stageId);
    this.errorMessage = '';
  }

  setGraphViewMode(viewMode: 'full' | 'journey' | 'direct') {
    this.graphViewMode = viewMode;
  }

  submitConceptSearch() {
    const query = this.conceptSearchQuery.trim().toLowerCase();
    if (!query) {
      return;
    }

    const exactMatch = this.stages.find(stage => stage.name.toLowerCase() === query);
    if (exactMatch) {
      this.openStage(exactMatch.id);
      return;
    }

    const partialMatch = this.stages.find(stage => stage.name.toLowerCase().includes(query));
    if (partialMatch) {
      this.openStage(partialMatch.id);
    }
  }

  getSearchSuggestions(): ConceptStage[] {
    const query = this.conceptSearchQuery.trim().toLowerCase();
    if (!query) {
      return this.stages.slice(0, 8);
    }

    return this.stages.filter(stage => stage.name.toLowerCase().includes(query)).slice(0, 8);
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
    const conceptId = this.selectedStage?.conceptId;
    if (!conceptId) {
      return [];
    }

    return this.stages.filter(
      stage => stage.conceptId === conceptId && this.getStageStatus(stage.id) !== 'done' && this.canCompleteStage(stage),
    );
  }

  getBlockedStages(): ConceptStage[] {
    const conceptId = this.selectedStage?.conceptId;
    if (!conceptId) {
      return [];
    }

    return this.stages.filter(
      stage => stage.conceptId === conceptId && this.getStageStatus(stage.id) !== 'done' && !this.canCompleteStage(stage),
    );
  }

  getDoneStages(): ConceptStage[] {
    const conceptId = this.selectedStage?.conceptId;
    if (!conceptId) {
      return [];
    }

    return this.stages.filter(stage => stage.conceptId === conceptId && this.getStageStatus(stage.id) === 'done');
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

  private loadStages(selectedStageId: number | null) {
    this.conceptsApi.getStageGraph().subscribe({
      next: stages => {
        this.stages = stages;
        this.refreshProgressSnapshot();

        if (selectedStageId) {
          this.selectLocalStage(selectedStageId);
          return;
        }

        this.selectedStageId = null;
        this.selectedConcept = null;
        this.stagePrerequisites = null;
        this.conceptSearchQuery = '';
      },
      error: () => {
        this.errorMessage = 'Could not load stages.';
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

  private selectLocalStage(stageId: number) {
    const stage = this.stages.find(s => s.id === stageId) ?? null;
    this.selectedStageId = stageId;
    this.selectedConcept = null;
    this.conceptSearchQuery = stage?.name ?? this.conceptSearchQuery;

    if (!stage) {
      this.stagePrerequisites = null;
      return;
    }

    this.loadStagePrerequisites(stageId);
  }

  private refreshProgressSnapshot() {
    this.progressByStageId = this.stages.reduce<Record<number, LearnerProgressStatus>>((snapshot, stage) => {
      snapshot[stage.id] = this.learnerProgress.getStageStatus(stage.id);
      return snapshot;
    }, {});
  }
}
