import { Injectable } from '@angular/core';

const adminKeyStorageKey = 'quarky-admin-key';

@Injectable({
  providedIn: 'root',
})
export class AdminSessionService {
  getAdminKey(): string {
    return localStorage.getItem(adminKeyStorageKey)?.trim() ?? '';
  }

  setAdminKey(adminKey: string) {
    localStorage.setItem(adminKeyStorageKey, adminKey.trim());
  }

  clearAdminKey() {
    localStorage.removeItem(adminKeyStorageKey);
  }

  hasAdminKey(): boolean {
    return this.getAdminKey().length > 0;
  }
}
