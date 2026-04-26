import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments';
import { Concept, ConceptPrerequisites, ConceptWriteModel } from '@models/concept.model';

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

  addDependency(conceptId: number, dependencyId: number, adminKey: string): Observable<Concept> {
    return this.http.post<Concept>(`${this.apiUrl}/${conceptId}/dependencies/${dependencyId}`, {}, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  removeDependency(conceptId: number, dependencyId: number, adminKey: string): Observable<Concept> {
    return this.http.delete<Concept>(`${this.apiUrl}/${conceptId}/dependencies/${dependencyId}`, {
      headers: this.createAdminHeaders(adminKey),
    });
  }

  private createAdminHeaders(adminKey: string): HttpHeaders {
    return new HttpHeaders({
      'X-Admin-Key': adminKey,
    });
  }
}
