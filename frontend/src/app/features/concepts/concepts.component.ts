import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  Concept,
  ConceptStage,
  ConceptWriteModel,
  StagePrerequisites,
  StageWriteModel,
} from '@models/concept.model';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { AdminSessionService } from './admin-session.service';
import { ConceptsApiService } from './concepts-api.service';

@Component({
  selector: 'app-concepts',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    TextareaModule,
  ],
  templateUrl: './concepts.component.html',
  styleUrl: './concepts.component.css',
})
export class ConceptsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly conceptsApi = inject(ConceptsApiService);
  private readonly adminSession = inject(AdminSessionService);

  concepts: Concept[] = [];
  selectedConcept: Concept | null = null;
  selectedStageId: number | null = null;
  stagePrerequisites: StagePrerequisites | null = null;
  conceptDraft: ConceptWriteModel = this.emptyConceptDraft();
  stageDraft: StageWriteModel = this.emptyStageDraft();
  selectedDependencyStageId: number | null = null;
  adminKeyInput = this.adminSession.getAdminKey();
  isSavingConcept = false;
  isSavingStage = false;
  errorMessage = '';

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const conceptId = Number(params.get('id'));
      this.loadConcepts(Number.isNaN(conceptId) ? null : conceptId);
    });
  }

  get selectedStage(): ConceptStage | null {
    return this.selectedConcept?.stages.find(stage => stage.id === this.selectedStageId) ?? null;
  }

  get availableStageDependencies(): ConceptStage[] {
    if (!this.selectedStage) {
      return [];
    }

    const existingIds = new Set(this.selectedStage.dependencies.map(dependency => dependency.id));
    return this.concepts
      .flatMap(concept => concept.stages)
      .filter(stage => stage.id !== this.selectedStage?.id && !existingIds.has(stage.id))
      .sort((left, right) => {
        const conceptCompare = this.getConceptName(left.conceptId).localeCompare(this.getConceptName(right.conceptId));
        return conceptCompare !== 0 ? conceptCompare : left.name.localeCompare(right.name);
      });
  }

  get hasAdminKey(): boolean {
    return this.adminSession.hasAdminKey();
  }

  saveAdminKey() {
    const adminKey = this.adminKeyInput.trim();
    if (!adminKey) {
      this.errorMessage = 'Enter the admin key to unlock editing.';
      return;
    }

    this.adminSession.setAdminKey(adminKey);
    this.adminKeyInput = adminKey;
    this.errorMessage = '';
  }

  clearAdminKey() {
    this.adminSession.clearAdminKey();
    this.adminKeyInput = '';
    this.errorMessage = '';
  }

  startCreateConcept() {
    this.selectedConcept = null;
    this.selectedStageId = null;
    this.stagePrerequisites = null;
    this.selectedDependencyStageId = null;
    this.errorMessage = '';
    this.conceptDraft = this.emptyConceptDraft();
    this.stageDraft = this.emptyStageDraft();
    void this.router.navigate(['/admin/concepts']);
  }

  selectConcept(conceptId: number) {
    void this.router.navigate(['/admin/concepts', conceptId]);
  }

  selectStage(stageId: number) {
    this.selectedStageId = stageId;
    this.selectedDependencyStageId = null;
    const stage = this.selectedStage;
    this.stageDraft = stage
      ? { name: stage.name, description: stage.description }
      : this.emptyStageDraft();

    if (stage) {
      this.loadStagePrerequisites(stage.id);
    } else {
      this.stagePrerequisites = null;
    }
  }

  startCreateStage() {
    this.selectedStageId = null;
    this.selectedDependencyStageId = null;
    this.stagePrerequisites = null;
    this.stageDraft = this.emptyStageDraft();
    this.errorMessage = '';
  }

  openLearnerView(conceptId: number) {
    void this.router.navigate(['/learn', conceptId]);
  }

  saveConcept() {
    const adminKey = this.requireAdminKey();
    if (!adminKey) {
      return;
    }

    const payload = {
      name: this.conceptDraft.name.trim(),
      description: this.conceptDraft.description.trim(),
    };

    if (!payload.name) {
      this.errorMessage = 'Concepts need a name.';
      return;
    }

    this.isSavingConcept = true;
    this.errorMessage = '';

    if (this.selectedConcept) {
      this.conceptsApi.updateConcept(this.selectedConcept.id, payload, adminKey).subscribe({
        next: concept => {
          this.upsertConcept(concept);
          this.selectLocalConcept(concept.id, this.selectedStageId);
          this.isSavingConcept = false;
        },
        error: error => {
          this.errorMessage = this.getWriteErrorMessage(error, 'Could not save the concept.');
          this.isSavingConcept = false;
        },
      });
      return;
    }

    this.conceptsApi.createConcept(payload, adminKey).subscribe({
      next: concept => {
        this.concepts = [...this.concepts, concept].sort((left, right) => left.name.localeCompare(right.name));
        this.isSavingConcept = false;
        this.selectConcept(concept.id);
      },
      error: error => {
        this.errorMessage = this.getWriteErrorMessage(error, 'Could not create the concept.');
        this.isSavingConcept = false;
      },
    });
  }

  saveStage() {
    if (!this.selectedConcept) {
      this.errorMessage = 'Pick a concept first before creating a stage.';
      return;
    }

    const adminKey = this.requireAdminKey();
    if (!adminKey) {
      return;
    }

    const payload = {
      name: this.stageDraft.name.trim(),
      description: this.stageDraft.description.trim(),
    };

    if (!payload.name) {
      this.errorMessage = 'Stages need a name.';
      return;
    }

    this.isSavingStage = true;
    this.errorMessage = '';

    if (this.selectedStage) {
      const selectedStageId = this.selectedStage.id;
      this.conceptsApi.updateStage(selectedStageId, payload, adminKey).subscribe({
        next: concept => {
          this.upsertConcept(concept);
          this.selectLocalConcept(concept.id, selectedStageId);
          this.isSavingStage = false;
        },
        error: error => {
          this.errorMessage = this.getWriteErrorMessage(error, 'Could not save the stage.');
          this.isSavingStage = false;
        },
      });
      return;
    }

    this.conceptsApi.createStage(this.selectedConcept.id, payload, adminKey).subscribe({
      next: concept => {
        this.upsertConcept(concept);
        const createdStageId = this.findStageIdByName(concept, payload.name);
        this.selectLocalConcept(concept.id, createdStageId);
        this.isSavingStage = false;
      },
      error: error => {
        this.errorMessage = this.getWriteErrorMessage(error, 'Could not create the stage.');
        this.isSavingStage = false;
      },
    });
  }

  deleteSelectedConcept() {
    if (!this.selectedConcept) {
      return;
    }

    const adminKey = this.requireAdminKey();
    if (!adminKey) {
      return;
    }

    const conceptId = this.selectedConcept.id;
    this.conceptsApi.deleteConcept(conceptId, adminKey).subscribe({
      next: () => {
        this.concepts = this.concepts.filter(concept => concept.id !== conceptId);
        this.startCreateConcept();
      },
      error: error => {
        this.errorMessage = this.getWriteErrorMessage(error, 'Could not delete the concept.');
      },
    });
  }

  deleteSelectedStage() {
    if (!this.selectedStage) {
      return;
    }

    const adminKey = this.requireAdminKey();
    if (!adminKey) {
      return;
    }

    const selectedStageId = this.selectedStage.id;
    this.conceptsApi.deleteStage(selectedStageId, adminKey).subscribe({
      next: concept => {
        this.upsertConcept(concept);
        this.selectLocalConcept(concept.id, concept.stages[0]?.id ?? null);
      },
      error: error => {
        this.errorMessage = this.getWriteErrorMessage(error, 'Could not delete the stage.');
      },
    });
  }

  addStageDependency() {
    if (!this.selectedStage || this.selectedDependencyStageId === null) {
      return;
    }

    const adminKey = this.requireAdminKey();
    if (!adminKey) {
      return;
    }

    const selectedStageId = this.selectedStage.id;
    this.errorMessage = '';
    this.conceptsApi.addStageDependency(selectedStageId, this.selectedDependencyStageId, adminKey).subscribe({
      next: concept => {
        this.selectedDependencyStageId = null;
        this.upsertConcept(concept);
        this.selectLocalConcept(concept.id, selectedStageId);
      },
      error: error => {
        this.errorMessage = this.getWriteErrorMessage(error, 'Could not add that stage dependency.');
      },
    });
  }

  removeStageDependency(dependencyStageId: number) {
    if (!this.selectedStage) {
      return;
    }

    const adminKey = this.requireAdminKey();
    if (!adminKey) {
      return;
    }

    const selectedStageId = this.selectedStage.id;
    this.errorMessage = '';
    this.conceptsApi.removeStageDependency(selectedStageId, dependencyStageId, adminKey).subscribe({
      next: concept => {
        this.upsertConcept(concept);
        this.selectLocalConcept(concept.id, selectedStageId);
      },
      error: error => {
        this.errorMessage = this.getWriteErrorMessage(error, 'Could not remove that stage dependency.');
      },
    });
  }

  getConceptName(conceptId: number): string {
    return this.concepts.find(concept => concept.id === conceptId)?.name ?? 'Unknown concept';
  }

  private loadConcepts(selectedConceptId: number | null) {
    this.conceptsApi.getConcepts().subscribe({
      next: concepts => {
        this.concepts = concepts;

        if (selectedConceptId) {
          this.selectLocalConcept(selectedConceptId, this.selectedStageId);
          return;
        }

        this.selectedConcept = null;
        this.selectedStageId = null;
        this.stagePrerequisites = null;
        this.conceptDraft = this.emptyConceptDraft();
        this.stageDraft = this.emptyStageDraft();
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
        this.errorMessage = 'Could not compute the stage prerequisites.';
      },
    });
  }

  private selectLocalConcept(conceptId: number, preferredStageId: number | null) {
    const concept = this.concepts.find(candidate => candidate.id === conceptId) ?? null;
    this.selectedConcept = concept;
    this.conceptDraft = concept
      ? { name: concept.name, description: concept.description }
      : this.emptyConceptDraft();

    if (!concept) {
      this.selectedStageId = null;
      this.stageDraft = this.emptyStageDraft();
      this.stagePrerequisites = null;
      return;
    }

    const nextStageId = preferredStageId && concept.stages.some(stage => stage.id === preferredStageId)
      ? preferredStageId
      : concept.stages[0]?.id ?? null;

    if (nextStageId !== null) {
      this.selectStage(nextStageId);
      return;
    }

    this.selectedStageId = null;
    this.stageDraft = this.emptyStageDraft();
    this.stagePrerequisites = null;
  }

  private upsertConcept(updatedConcept: Concept) {
    const existingIndex = this.concepts.findIndex(concept => concept.id === updatedConcept.id);
    if (existingIndex === -1) {
      this.concepts = [...this.concepts, updatedConcept].sort((left, right) => left.name.localeCompare(right.name));
      return;
    }

    const nextConcepts = [...this.concepts];
    nextConcepts[existingIndex] = updatedConcept;
    this.concepts = nextConcepts.sort((left, right) => left.name.localeCompare(right.name));
  }

  private findStageIdByName(concept: Concept, stageName: string): number | null {
    const matches = concept.stages.filter(stage => stage.name === stageName);
    return matches.at(-1)?.id ?? null;
  }

  private emptyConceptDraft(): ConceptWriteModel {
    return {
      name: '',
      description: '',
    };
  }

  private emptyStageDraft(): StageWriteModel {
    return {
      name: '',
      description: '',
    };
  }

  private requireAdminKey(): string | null {
    const adminKey = this.adminSession.getAdminKey();
    if (!adminKey) {
      this.errorMessage = 'Enter the admin key to unlock editing.';
      return null;
    }

    return adminKey;
  }

  private getWriteErrorMessage(error: HttpErrorResponse, fallbackMessage: string): string {
    if (error.status === 401) {
      return 'Admin key required.';
    }

    if (error.status === 403) {
      return 'Admin key was rejected by the server.';
    }

    if (typeof error.error === 'string' && error.error.trim()) {
      return error.error;
    }

    return fallbackMessage;
  }
}
