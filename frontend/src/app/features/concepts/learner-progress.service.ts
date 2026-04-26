import { Injectable } from '@angular/core';

export type LearnerProgressStatus = 'not_started' | 'in_progress' | 'done';

type ProgressStore = Record<string, LearnerProgressStatus>;

const learnerProgressStorageKey = 'quarky-learner-stage-progress';

@Injectable({
  providedIn: 'root',
})
export class LearnerProgressService {
  getStageStatus(stageId: number): LearnerProgressStatus {
    const progress = this.readProgress();
    return progress[String(stageId)] ?? 'not_started';
  }

  setStageStatus(stageId: number, status: LearnerProgressStatus) {
    const progress = this.readProgress();
    progress[String(stageId)] = status;
    localStorage.setItem(learnerProgressStorageKey, JSON.stringify(progress));
  }

  clearStageStatus(stageId: number) {
    const progress = this.readProgress();
    delete progress[String(stageId)];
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
