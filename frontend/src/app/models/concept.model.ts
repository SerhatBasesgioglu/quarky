export interface ConceptDependency {
  id: number;
  name: string;
}

export interface Concept {
  id: number;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  dependencies: ConceptDependency[];
}

export interface ConceptPrerequisites {
  id: number;
  name: string;
  description: string;
  orderedPrerequisites: ConceptDependency[];
}

export interface ConceptWriteModel {
  name: string;
  description: string;
}
