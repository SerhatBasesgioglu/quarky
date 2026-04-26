import fs from 'node:fs';

function normalizeDependency(dependency) {
  if (typeof dependency === 'string') {
    const [concept, stage = 'Core'] = dependency.includes('::')
      ? dependency.split('::', 2)
      : [dependency, 'Core'];

    return {
      concept,
      stage,
    };
  }

  return {
    concept: dependency.concept ?? dependency.conceptName ?? dependency.name,
    stage: dependency.stage ?? dependency.stageName ?? 'Core',
  };
}

function normalizeConcept(concept) {
  const stages = Array.isArray(concept.stages) && concept.stages.length
    ? concept.stages.map(stage => ({
        name: stage.name,
        description: stage.description ?? '',
        dependencies: (stage.dependencies ?? []).map(normalizeDependency),
      }))
    : [{
        name: 'Core',
        description: concept.description ?? '',
        dependencies: (concept.dependencies ?? []).map(normalizeDependency),
      }];

  return {
    name: concept.name,
    description: concept.description ?? '',
    stages,
  };
}

const concepts = process.argv
  .slice(2)
  .flatMap(filePath => JSON.parse(fs.readFileSync(filePath, 'utf8')))
  .map(normalizeConcept);

process.stdout.write(`${JSON.stringify(concepts, null, 2)}\n`);
