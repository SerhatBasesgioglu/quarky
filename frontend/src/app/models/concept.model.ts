export interface ConceptDependency {
  id: number;
  name: string;
}

export interface StageReference {
  id: number;
  conceptId: number;
  conceptName: string;
  name: string;
}

export interface ConceptStage {
  id: number;
  conceptId: number;
  conceptName: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  dependencies: StageReference[];
}

export interface Concept {
  id: number;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  dependencies: ConceptDependency[];
  stages: ConceptStage[];
}

export interface ConceptPrerequisites {
  id: number;
  name: string;
  description: string;
  stages: ConceptStage[];
  orderedPrerequisites: StageReference[];
}

export interface StagePrerequisites {
  id: number;
  conceptId: number;
  conceptName: string;
  name: string;
  description: string;
  orderedPrerequisites: StageReference[];
}

export interface ConceptWriteModel {
  name: string;
  description: string;
}

export interface StageWriteModel {
  name: string;
  description: string;
}
