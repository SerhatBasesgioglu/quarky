import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  Concept,
  ConceptPrerequisites,
  ConceptWriteModel,
} from '@models/concept.model';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { environment } from '../../environments';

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
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apiUrl = `${environment.apiUrl}/api/concepts`;

  concepts: Concept[] = [];
  selectedConcept: Concept | null = null;
  prerequisites: ConceptPrerequisites | null = null;
  draft: ConceptWriteModel = this.emptyDraft();
  selectedDependencyId: number | null = null;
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

  startCreate() {
    this.selectedConcept = null;
    this.prerequisites = null;
    this.selectedDependencyId = null;
    this.errorMessage = '';
    this.draft = this.emptyDraft();
    void this.router.navigate(['/concepts']);
  }

  selectConcept(conceptId: number) {
    void this.router.navigate(['/concepts', conceptId]);
  }

  saveConcept() {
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
      this.http
        .put<Concept>(`${this.apiUrl}/${this.selectedConcept.id}`, payload)
        .subscribe({
          next: concept => {
            this.upsertConcept(concept);
            this.selectLocalConcept(concept.id);
            this.isSaving = false;
          },
          error: () => {
            this.errorMessage = 'Could not save the concept.';
            this.isSaving = false;
          },
        });
      return;
    }

    this.http.post<Concept>(this.apiUrl, payload).subscribe({
      next: concept => {
        this.concepts = [...this.concepts, concept].sort((left, right) =>
          left.name.localeCompare(right.name),
        );
        this.isSaving = false;
        this.selectConcept(concept.id);
      },
      error: () => {
        this.errorMessage = 'Could not create the concept.';
        this.isSaving = false;
      },
    });
  }

  deleteSelectedConcept() {
    if (!this.selectedConcept) {
      return;
    }

    const conceptId = this.selectedConcept.id;
    this.http.delete<void>(`${this.apiUrl}/${conceptId}`).subscribe({
      next: () => {
        this.concepts = this.concepts.filter(concept => concept.id !== conceptId);
        this.startCreate();
      },
      error: () => {
        this.errorMessage = 'Could not delete the concept.';
      },
    });
  }

  addDependency() {
    if (!this.selectedConcept || this.selectedDependencyId === null) {
      return;
    }

    this.errorMessage = '';
    this.http
      .post<Concept>(
        `${this.apiUrl}/${this.selectedConcept.id}/dependencies/${this.selectedDependencyId}`,
        {},
      )
      .subscribe({
        next: concept => {
          this.selectedDependencyId = null;
          this.upsertConcept(concept);
          this.selectLocalConcept(concept.id);
          this.loadPrerequisites(concept.id);
        },
        error: error => {
          this.errorMessage = error.error || 'Could not add that dependency.';
        },
      });
  }

  removeDependency(dependencyId: number) {
    if (!this.selectedConcept) {
      return;
    }

    this.errorMessage = '';
    this.http
      .delete<Concept>(`${this.apiUrl}/${this.selectedConcept.id}/dependencies/${dependencyId}`)
      .subscribe({
        next: concept => {
          this.upsertConcept(concept);
          this.selectLocalConcept(concept.id);
          this.loadPrerequisites(concept.id);
        },
        error: () => {
          this.errorMessage = 'Could not remove that dependency.';
        },
      });
  }

  private loadConcepts(selectedConceptId: number | null) {
    this.http.get<Concept[]>(this.apiUrl).subscribe({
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
    this.http.get<ConceptPrerequisites>(`${this.apiUrl}/${conceptId}/prerequisites`).subscribe({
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
}
