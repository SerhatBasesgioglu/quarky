using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Quarky.Controllers;

[Route("api/[controller]")]
[ApiController]
public class ConceptsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IConfiguration _configuration;
    private const string AdminKeyHeaderName = "X-Admin-Key";

    public ConceptsController(AppDbContext context, IConfiguration configuration)
    {
        _context = context;
        _configuration = configuration;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ConceptSummaryDto>>> GetConcepts()
    {
        var concepts = await _context.Concepts
            .Include(c => c.Dependencies)
            .OrderBy(c => c.Name)
            .ToListAsync();

        return concepts.Select(MapConceptSummary).ToList();
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ConceptSummaryDto>> GetConcept(int id)
    {
        var concept = await _context.Concepts
            .Include(c => c.Dependencies)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (concept == null)
        {
            return NotFound();
        }

        return MapConceptSummary(concept);
    }

    [HttpPost]
    public async Task<ActionResult<ConceptSummaryDto>> CreateConcept(CreateOrUpdateConceptRequest request)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var now = DateTime.UtcNow;
        var concept = new Concept
        {
            Name = request.Name.Trim(),
            Description = request.Description.Trim(),
            CreatedAt = now,
            UpdatedAt = now,
        };

        _context.Concepts.Add(concept);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetConcept), new { id = concept.Id }, MapConceptSummary(concept));
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<ConceptSummaryDto>> UpdateConcept(int id, CreateOrUpdateConceptRequest request)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var concept = await _context.Concepts
            .Include(c => c.Dependencies)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (concept == null)
        {
            return NotFound();
        }

        concept.Name = request.Name.Trim();
        concept.Description = request.Description.Trim();
        concept.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(MapConceptSummary(concept));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteConcept(int id)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var concept = await _context.Concepts.FindAsync(id);
        if (concept == null)
        {
            return NotFound();
        }

        _context.Concepts.Remove(concept);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    [HttpGet("{id}/dependencies")]
    public async Task<ActionResult<IEnumerable<DependencyDto>>> GetDependencies(int id)
    {
        var concept = await _context.Concepts
            .Include(c => c.Dependencies)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (concept == null)
        {
            return NotFound();
        }

        return concept.Dependencies
            .OrderBy(d => d.Name)
            .Select(MapDependency)
            .ToList();
    }

    [HttpPost("{id}/dependencies/{dependencyId}")]
    public async Task<ActionResult<ConceptSummaryDto>> AddDependency(int id, int dependencyId)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        if (id == dependencyId)
        {
            return BadRequest("A concept cannot depend on itself.");
        }

        var concept = await _context.Concepts
            .Include(c => c.Dependencies)
            .FirstOrDefaultAsync(c => c.Id == id);
        var dependency = await _context.Concepts.FindAsync(dependencyId);

        if (concept == null || dependency == null)
        {
            return NotFound();
        }

        if (await WouldCreateCycle(id, dependencyId))
        {
            return BadRequest("That dependency would create a cycle.");
        }

        if (!concept.Dependencies.Any(d => d.Id == dependencyId))
        {
            concept.Dependencies.Add(dependency);
            concept.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        concept = await _context.Concepts
            .Include(c => c.Dependencies)
            .FirstAsync(c => c.Id == id);

        return Ok(MapConceptSummary(concept));
    }

    [HttpDelete("{id}/dependencies/{dependencyId}")]
    public async Task<ActionResult<ConceptSummaryDto>> RemoveDependency(int id, int dependencyId)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var concept = await _context.Concepts
            .Include(c => c.Dependencies)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (concept == null)
        {
            return NotFound();
        }

        var dependency = concept.Dependencies.FirstOrDefault(d => d.Id == dependencyId);
        if (dependency == null)
        {
            return NotFound();
        }

        concept.Dependencies.Remove(dependency);
        concept.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return Ok(MapConceptSummary(concept));
    }

    [HttpGet("{id}/prerequisites")]
    public async Task<ActionResult<ConceptPrerequisitesDto>> GetPrerequisites(int id)
    {
        var concepts = await _context.Concepts
            .Include(c => c.Dependencies)
            .ToListAsync();

        var conceptsById = concepts.ToDictionary(c => c.Id);
        if (!conceptsById.TryGetValue(id, out var concept))
        {
            return NotFound();
        }

        var ordered = new List<Concept>();
        var visited = new HashSet<int>();
        CollectDependencies(concept, conceptsById, visited, ordered);

        return new ConceptPrerequisitesDto(
            concept.Id,
            concept.Name,
            concept.Description,
            ordered.Select(MapDependency).ToList());
    }

    private static ConceptSummaryDto MapConceptSummary(Concept concept)
    {
        return new ConceptSummaryDto(
            concept.Id,
            concept.Name,
            concept.Description,
            concept.CreatedAt,
            concept.UpdatedAt,
            concept.Dependencies
                .OrderBy(d => d.Name)
                .Select(MapDependency)
                .ToList());
    }

    private static DependencyDto MapDependency(Concept concept)
    {
        return new DependencyDto(concept.Id, concept.Name);
    }

    private static void CollectDependencies(
        Concept concept,
        IReadOnlyDictionary<int, Concept> conceptsById,
        ISet<int> visited,
        ICollection<Concept> ordered)
    {
        foreach (var dependency in concept.Dependencies.OrderBy(d => d.Name))
        {
            if (!visited.Add(dependency.Id))
            {
                continue;
            }

            if (conceptsById.TryGetValue(dependency.Id, out var fullDependency))
            {
                CollectDependencies(fullDependency, conceptsById, visited, ordered);
                ordered.Add(fullDependency);
            }
        }
    }

    private async Task<bool> WouldCreateCycle(int conceptId, int dependencyId)
    {
        var concepts = await _context.Concepts
            .Include(c => c.Dependencies)
            .ToListAsync();

        var conceptsById = concepts.ToDictionary(c => c.Id);
        if (!conceptsById.TryGetValue(dependencyId, out var dependency))
        {
            return false;
        }

        var visited = new HashSet<int>();
        return HasPathToConcept(dependency, conceptId, conceptsById, visited);
    }

    private ActionResult? RequireAdminKey()
    {
        var configuredAdminKey = _configuration["Admin:Key"];
        if (string.IsNullOrWhiteSpace(configuredAdminKey))
        {
            return StatusCode(StatusCodes.Status500InternalServerError,
                "Admin key is not configured on the server.");
        }

        if (!Request.Headers.TryGetValue(AdminKeyHeaderName, out var suppliedAdminKey)
            || string.IsNullOrWhiteSpace(suppliedAdminKey))
        {
            return Unauthorized("Admin key required.");
        }

        if (!string.Equals(suppliedAdminKey.ToString(), configuredAdminKey, StringComparison.Ordinal))
        {
            return Forbid();
        }

        return null;
    }

    private static bool HasPathToConcept(
        Concept concept,
        int targetId,
        IReadOnlyDictionary<int, Concept> conceptsById,
        ISet<int> visited)
    {
        if (!visited.Add(concept.Id))
        {
            return false;
        }

        if (concept.Id == targetId)
        {
            return true;
        }

        foreach (var dependency in concept.Dependencies)
        {
            if (conceptsById.TryGetValue(dependency.Id, out var fullDependency)
                && HasPathToConcept(fullDependency, targetId, conceptsById, visited))
            {
                return true;
            }
        }

        return false;
    }
}

public record CreateOrUpdateConceptRequest(string Name, string Description);

public record DependencyDto(int Id, string Name);

public record ConceptSummaryDto(
    int Id,
    string Name,
    string Description,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<DependencyDto> Dependencies);

public record ConceptPrerequisitesDto(
    int Id,
    string Name,
    string Description,
    IReadOnlyList<DependencyDto> OrderedPrerequisites);
