import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { Concept, ConceptPrerequisites } from '@models/concept.model';
import { ConceptsApiService } from './concepts-api.service';
import {
  LearnerConceptStatus,
  LearnerProgressService,
} from './learner-progress.service';

@Component({
  selector: 'app-learner-concepts',
  imports: [CommonModule, RouterLink, ButtonModule],
  templateUrl: './learner-concepts.component.html',
})
export class LearnerConceptsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly conceptsApi = inject(ConceptsApiService);
  private readonly learnerProgress = inject(LearnerProgressService);

  concepts: Concept[] = [];
  selectedConcept: Concept | null = null;
  prerequisites: ConceptPrerequisites | null = null;
  errorMessage = '';

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const conceptId = Number(params.get('id'));
      this.loadConcepts(Number.isNaN(conceptId) ? null : conceptId);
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

  markSelectedConcept(status: LearnerConceptStatus) {
    if (!this.selectedConcept) {
      return;
    }

    if (status === 'done' && !this.canCompleteSelectedConcept()) {
      this.errorMessage = 'Finish every prerequisite first before marking this concept done.';
      return;
    }

    this.learnerProgress.setStatus(this.selectedConcept.id, status);
    this.errorMessage = '';
  }

  resetSelectedConcept() {
    if (!this.selectedConcept) {
      return;
    }

    this.learnerProgress.clearStatus(this.selectedConcept.id);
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

        if (selectedConceptId) {
          this.selectLocalConcept(selectedConceptId);
          this.loadPrerequisites(selectedConceptId);
          return;
        }

        this.selectedConcept = null;
        this.prerequisites = null;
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
  }
}
