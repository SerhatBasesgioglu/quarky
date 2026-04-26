import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Concept, ConceptPrerequisites, ConceptWriteModel } from '@models/concept.model';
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
  prerequisites: ConceptPrerequisites | null = null;
  draft: ConceptWriteModel = this.emptyDraft();
  selectedDependencyId: number | null = null;
  adminKeyInput = this.adminSession.getAdminKey();
  isSaving = false;
  errorMessage = '';

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const conceptId = Number(params.get('id'));
      this.loadConcepts(Number.isNaN(conceptId) ? null : conceptId);
    });
  }

  get availableDependencies(): Concept[] {
    if (!this.selectedConcept) {
      return [];
    }

    const existingIds = new Set(this.selectedConcept.dependencies.map(dependency => dependency.id));
    return this.concepts.filter(
      concept => concept.id !== this.selectedConcept?.id && !existingIds.has(concept.id),
    );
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

  startCreate() {
    this.selectedConcept = null;
    this.prerequisites = null;
    this.selectedDependencyId = null;
    this.errorMessage = '';
    this.draft = this.emptyDraft();
    void this.router.navigate(['/admin/concepts']);
  }

  selectConcept(conceptId: number) {
    void this.router.navigate(['/admin/concepts', conceptId]);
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
      name: this.draft.name.trim(),
      description: this.draft.description.trim(),
    };

    if (!payload.name) {
      this.errorMessage = 'Concepts need a name.';
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';

    if (this.selectedConcept) {
      this.conceptsApi
        .updateConcept(this.selectedConcept.id, payload, adminKey)
        .subscribe({
          next: concept => {
            this.upsertConcept(concept);
            this.selectLocalConcept(concept.id);
            this.isSaving = false;
          },
          error: error => {
            this.errorMessage = this.getWriteErrorMessage(error, 'Could not save the concept.');
            this.isSaving = false;
          },
        });
      return;
    }

    this.conceptsApi.createConcept(payload, adminKey).subscribe({
      next: concept => {
        this.concepts = [...this.concepts, concept].sort((left, right) =>
          left.name.localeCompare(right.name),
        );
        this.isSaving = false;
        this.selectConcept(concept.id);
      },
      error: error => {
        this.errorMessage = this.getWriteErrorMessage(error, 'Could not create the concept.');
        this.isSaving = false;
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
        this.startCreate();
      },
      error: error => {
        this.errorMessage = this.getWriteErrorMessage(error, 'Could not delete the concept.');
      },
    });
  }

  addDependency() {
    if (!this.selectedConcept || this.selectedDependencyId === null) {
      return;
    }

    const adminKey = this.requireAdminKey();
    if (!adminKey) {
      return;
    }

    this.errorMessage = '';
    this.conceptsApi
      .addDependency(this.selectedConcept.id, this.selectedDependencyId, adminKey)
      .subscribe({
        next: concept => {
          this.selectedDependencyId = null;
          this.upsertConcept(concept);
          this.selectLocalConcept(concept.id);
          this.loadPrerequisites(concept.id);
        },
        error: error => {
          this.errorMessage = this.getWriteErrorMessage(error, 'Could not add that dependency.');
        },
      });
  }

  removeDependency(dependencyId: number) {
    if (!this.selectedConcept) {
      return;
    }

    const adminKey = this.requireAdminKey();
    if (!adminKey) {
      return;
    }

    this.errorMessage = '';
    this.conceptsApi
      .removeDependency(this.selectedConcept.id, dependencyId, adminKey)
      .subscribe({
        next: concept => {
          this.upsertConcept(concept);
          this.selectLocalConcept(concept.id);
          this.loadPrerequisites(concept.id);
        },
        error: error => {
          this.errorMessage = this.getWriteErrorMessage(error, 'Could not remove that dependency.');
        },
      });
  }

  private loadConcepts(selectedConceptId: number | null) {
    this.conceptsApi.getConcepts().subscribe({
      next: concepts => {
        this.concepts = concepts;

        if (selectedConceptId) {
          this.selectLocalConcept(selectedConceptId);
          this.loadPrerequisites(selectedConceptId);
          return;
        }

        this.selectedConcept = null;
        this.prerequisites = null;
        this.draft = this.emptyDraft();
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
    const concept = this.concepts.find(candidate => candidate.id === conceptId) || null;
    this.selectedConcept = concept;
    this.selectedDependencyId = null;
    this.draft = concept
      ? { name: concept.name, description: concept.description }
      : this.emptyDraft();
  }

  private upsertConcept(updatedConcept: Concept) {
    const existingIndex = this.concepts.findIndex(concept => concept.id === updatedConcept.id);
    if (existingIndex === -1) {
      this.concepts = [...this.concepts, updatedConcept].sort((left, right) =>
        left.name.localeCompare(right.name),
      );
      return;
    }

    const nextConcepts = [...this.concepts];
    nextConcepts[existingIndex] = updatedConcept;
    this.concepts = nextConcepts.sort((left, right) => left.name.localeCompare(right.name));
  }

  private emptyDraft(): ConceptWriteModel {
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
