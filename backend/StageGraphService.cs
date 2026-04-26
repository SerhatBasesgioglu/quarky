using Microsoft.EntityFrameworkCore;

namespace Quarky;

public class StageGraphService
{
    private readonly AppDbContext _context;

    public StageGraphService(AppDbContext context)
    {
        _context = context;
    }

    public Task<List<Concept>> LoadConceptGraphAsync()
    {
        return _context.Concepts
            .Include(c => c.Stages)
                .ThenInclude(s => s.Dependencies)
                    .ThenInclude(d => d.Concept)
            .OrderBy(c => c.Name)
            .ToListAsync();
    }

    public Task<List<ConceptStage>> LoadStageGraphAsync()
    {
        return _context.ConceptStages
            .Include(s => s.Concept)
            .Include(s => s.Dependencies)
                .ThenInclude(d => d.Concept)
            .OrderBy(s => s.Name)
            .ToListAsync();
    }

    public async Task<bool> WouldCreateCycleAsync(int stageId, int dependencyStageId)
    {
        var stages = await LoadStageGraphAsync();
        var stagesById = stages.ToDictionary(stage => stage.Id);

        if (!stagesById.TryGetValue(dependencyStageId, out var dependencyStage))
        {
            return false;
        }

        return HasPathToStage(dependencyStage, stageId, stagesById, new HashSet<int>());
    }

    public static IReadOnlyList<ConceptStage> CollectOrderedPrerequisites(
        ConceptStage stage,
        IReadOnlyDictionary<int, ConceptStage> stagesById,
        Func<ConceptStage, bool>? includeStage = null)
    {
        var ordered = new List<ConceptStage>();
        CollectDependencies(stage, stagesById, new HashSet<int>(), ordered, includeStage);
        return ordered;
    }

    private static void CollectDependencies(
        ConceptStage stage,
        IReadOnlyDictionary<int, ConceptStage> stagesById,
        ISet<int> visited,
        ICollection<ConceptStage> ordered,
        Func<ConceptStage, bool>? includeStage)
    {
        foreach (var dependency in stage.Dependencies
                     .OrderBy(candidate => candidate.Concept.Name)
                     .ThenBy(candidate => candidate.Name))
        {
            if (!visited.Add(dependency.Id))
            {
                continue;
            }

            if (!stagesById.TryGetValue(dependency.Id, out var fullDependency))
            {
                continue;
            }

            CollectDependencies(fullDependency, stagesById, visited, ordered, includeStage);

            if (includeStage is null || includeStage(fullDependency))
            {
                ordered.Add(fullDependency);
            }
        }
    }

    private static bool HasPathToStage(
        ConceptStage stage,
        int targetStageId,
        IReadOnlyDictionary<int, ConceptStage> stagesById,
        ISet<int> visited)
    {
        if (!visited.Add(stage.Id))
        {
            return false;
        }

        if (stage.Id == targetStageId)
        {
            return true;
        }

        foreach (var dependency in stage.Dependencies)
        {
            if (stagesById.TryGetValue(dependency.Id, out var fullDependency)
                && HasPathToStage(fullDependency, targetStageId, stagesById, visited))
            {
                return true;
            }
        }

        return false;
    }
}
