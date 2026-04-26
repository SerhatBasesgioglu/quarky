import { Injectable } from '@angular/core';

export type LearnerConceptStatus = 'not_started' | 'in_progress' | 'done';

type ProgressStore = Record<string, LearnerConceptStatus>;

const learnerProgressStorageKey = 'quarky-learner-progress';

@Injectable({
  providedIn: 'root',
})
export class LearnerProgressService {
  getStatus(conceptId: number): LearnerConceptStatus {
    const progress = this.readProgress();
    return progress[String(conceptId)] ?? 'not_started';
  }

  setStatus(conceptId: number, status: LearnerConceptStatus) {
    const progress = this.readProgress();
    progress[String(conceptId)] = status;
    localStorage.setItem(learnerProgressStorageKey, JSON.stringify(progress));
  }

  clearStatus(conceptId: number) {
    const progress = this.readProgress();
    delete progress[String(conceptId)];
    localStorage.setItem(learnerProgressStorageKey, JSON.stringify(progress));
  }

  private readProgress(): ProgressStore {
    const raw = localStorage.getItem(learnerProgressStorageKey);
    if (!raw) {
      return {};
    }

    try {
      return JSON.parse(raw) as ProgressStore;
    } catch {
      return {};
    }
  }
}
