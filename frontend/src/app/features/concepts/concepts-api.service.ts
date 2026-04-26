import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments';
import {
  Concept,
  ConceptStage,
  ConceptPrerequisites,
  ConceptWriteModel,
  StagePrerequisites,
  StageWriteModel,
} from '@models/concept.model';

@Injectable({
  providedIn: 'root',
})
export class ConceptsApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/concepts`;

  getConcepts(): Observable<Concept[]> {
    return this.http.get<Concept[]>(this.apiUrl);
  }

  getPrerequisites(conceptId: number): Observable<ConceptPrerequisites> {
    return this.http.get<ConceptPrerequisites>(`${this.apiUrl}/${conceptId}/prerequisites`);
  }

  getStagePrerequisites(stageId: number): Observable<StagePrerequisites> {
    return this.http.get<StagePrerequisites>(`${environment.apiUrl}/api/stages/${stageId}/prerequisites`);
  }

  getStageGraph(): Observable<ConceptStage[]> {
    return this.http.get<ConceptStage[]>(`${environment.apiUrl}/api/stages/graph`);
  }

  createConcept(payload: ConceptWriteModel, adminKey: string): Observable<Concept> {
    return this.http.post<Concept>(this.apiUrl, payload, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  updateConcept(conceptId: number, payload: ConceptWriteModel, adminKey: string): Observable<Concept> {
    return this.http.put<Concept>(`${this.apiUrl}/${conceptId}`, payload, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  deleteConcept(conceptId: number, adminKey: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${conceptId}`, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  createStage(conceptId: number, payload: StageWriteModel, adminKey: string): Observable<Concept> {
    return this.http.post<Concept>(`${this.apiUrl}/${conceptId}/stages`, payload, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  updateStage(stageId: number, payload: StageWriteModel, adminKey: string): Observable<Concept> {
    return this.http.put<Concept>(`${environment.apiUrl}/api/stages/${stageId}`, payload, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  deleteStage(stageId: number, adminKey: string): Observable<Concept> {
    return this.http.delete<Concept>(`${environment.apiUrl}/api/stages/${stageId}`, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  addStageDependency(stageId: number, dependencyStageId: number, adminKey: string): Observable<Concept> {
    return this.http.post<Concept>(`${environment.apiUrl}/api/stages/${stageId}/dependencies/${dependencyStageId}`, {}, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  removeStageDependency(stageId: number, dependencyStageId: number, adminKey: string): Observable<Concept> {
    return this.http.delete<Concept>(`${environment.apiUrl}/api/stages/${stageId}/dependencies/${dependencyStageId}`, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  private createAdminHeaders(adminKey: string): HttpHeaders {
    return new HttpHeaders({
      'X-Admin-Key': adminKey,
    });
  }
}
