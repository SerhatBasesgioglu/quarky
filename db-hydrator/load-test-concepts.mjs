const tracks = [
  {
    prefix: 'Frontend Track',
    anchors: ['Programming Basics', 'JavaScript', 'TypeScript', 'Angular'],
    extraDependencies(step) {
      const dependencies = [];
      if (step % 5 === 0) {
        dependencies.push('Full-stack Web App');
      }

      return dependencies;
    },
  },
  {
    prefix: 'Backend Track',
    anchors: ['Programming Basics', 'C#', '.NET', 'ASP.NET Core'],
    extraDependencies(step) {
      const dependencies = [];
      if (step % 5 === 0) {
        dependencies.push('Full-stack Web App');
      }

      return dependencies;
    },
  },
  {
    prefix: 'Data Track',
    anchors: ['Programming Basics', 'PostgreSQL', 'Data Structures'],
    extraDependencies(step) {
      const dependencies = [];
      if (step % 5 === 0) {
        dependencies.push('Full-stack Web App');
      }

      return dependencies;
    },
  },
  {
    prefix: 'Platform Track',
    anchors: ['Linux', 'Docker', 'Kubernetes', 'Cloud Infrastructure'],
    extraDependencies(step) {
      const dependencies = [];
      if (step % 5 === 0) {
        dependencies.push('Full-stack Web App');
      }
      if (step >= 8) {
        dependencies.push('Platform Operations');
      }

      return dependencies;
    },
  },
  {
    prefix: 'Security Track',
    anchors: ['Networking Basics', 'TLS', 'Authentication', 'Authorization'],
    extraDependencies(step) {
      const dependencies = [];
      if (step % 5 === 0) {
        dependencies.push('Full-stack Web App');
      }
      if (step >= 10) {
        dependencies.push('Secure Web App');
      }

      return dependencies;
    },
  },
  {
    prefix: 'Observability Track',
    anchors: ['HTTP', 'Prometheus', 'Grafana', 'Observability'],
    extraDependencies(step) {
      const dependencies = [];
      if (step % 5 === 0) {
        dependencies.push('Full-stack Web App');
      }
      if (step >= 12) {
        dependencies.push('Scalable Web Platform');
      }

      return dependencies;
    },
  },
  {
    prefix: 'DevOps Track',
    anchors: ['Git', 'CI/CD', 'Docker', 'Terraform'],
    extraDependencies(step) {
      return step % 5 === 0 ? ['Full-stack Web App'] : [];
    },
  },
  {
    prefix: 'API Track',
    anchors: ['HTTP', 'REST API', 'API Design', 'ASP.NET Core'],
    extraDependencies(step) {
      return step % 5 === 0 ? ['Full-stack Web App'] : [];
    },
  },
  {
    prefix: 'Architecture Track',
    anchors: ['Programming Basics', 'Microservices', 'Event-Driven Systems', 'Scalable Web Platform'],
    extraDependencies(step) {
      const dependencies = [];
      if (step % 5 === 0) {
        dependencies.push('Full-stack Web App');
      }
      if (step >= 15) {
        dependencies.push('Developer Platform');
      }

      return dependencies;
    },
  },
  {
    prefix: 'Quality Track',
    anchors: ['Programming Basics', 'Algorithms', 'CI/CD', 'Full-stack Web App'],
    extraDependencies(step) {
      const dependencies = [];
      if (step >= 6) {
        dependencies.push('API Design');
      }

      return dependencies;
    },
  },
];

function buildDependencies(track, step) {
  const dependencies = new Set();

  if (step === 1) {
    dependencies.add(track.anchors[0]);
    dependencies.add(track.anchors[1]);
  } else {
    dependencies.add(`${track.prefix} ${String(step - 1).padStart(2, '0')}`);

    if (step > 2) {
      dependencies.add(`${track.prefix} ${String(step - 2).padStart(2, '0')}`);
    }

    const anchorIndex = Math.min(track.anchors.length - 1, Math.floor(step / 5));
    dependencies.add(track.anchors[anchorIndex]);
  }

  if (step % 4 === 0) {
    dependencies.add(track.anchors[track.anchors.length - 1]);
  }

  for (const dependency of track.extraDependencies(step)) {
    dependencies.add(dependency);
  }

  return [...dependencies];
}

const concepts = [];

for (const track of tracks) {
  for (let step = 1; step <= 20; step += 1) {
    const conceptName = `${track.prefix} ${String(step).padStart(2, '0')}`;
    const dependencyConcepts = buildDependencies(track, step);
    concepts.push({
      name: conceptName,
      description: `${track.prefix} concept ${step} expands the synthetic graph for load testing with a deeper progression branch.`,
      stages: [
        {
          name: 'Foundations',
          description: `Foundational stage for ${conceptName}.`,
          dependencies: dependencyConcepts.slice(0, 2),
        },
        {
          name: 'Practice',
          description: `Practice stage for ${conceptName}.`,
          dependencies: [`${conceptName}::Foundations`, ...dependencyConcepts.slice(0, 1)],
        },
        {
          name: 'Integration',
          description: `Integration stage for ${conceptName}.`,
          dependencies: [`${conceptName}::Practice`, ...dependencyConcepts],
        },
      ],
    });
  }
}

process.stdout.write(`${JSON.stringify(concepts, null, 2)}\n`);
