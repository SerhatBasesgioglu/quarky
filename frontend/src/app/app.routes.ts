import { Routes } from '@angular/router';
import { NotesComponent } from './features/notes/notes.component';
import { ConceptsComponent } from './features/concepts/concepts.component';
import { LearnerConceptsComponent } from './features/concepts/learner-concepts.component';

export const routes: Routes = [
  { path: 'admin/concepts/:id', component: ConceptsComponent },
  { path: 'admin/concepts', component: ConceptsComponent },
  { path: 'learn/:id', component: LearnerConceptsComponent },
  { path: 'learn', component: LearnerConceptsComponent },
  { path: 'notes', component: NotesComponent },
  { path: '', redirectTo: 'learn', pathMatch: 'full' },
  { path: '**', redirectTo: 'learn', pathMatch: 'full' },
];
