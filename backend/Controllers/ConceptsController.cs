using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Quarky.Controllers;

[Route("api/[controller]")]
[ApiController]
public class ConceptsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IConfiguration _configuration;
    private readonly StageGraphService _graphService;
    private const string AdminKeyHeaderName = "X-Admin-Key";

    public ConceptsController(AppDbContext context, IConfiguration configuration, StageGraphService graphService)
    {
        _context = context;
        _configuration = configuration;
        _graphService = graphService;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ConceptSummaryDto>>> GetConcepts()
    {
        var concepts = await _graphService.LoadConceptGraphAsync();
        return concepts.Select(MapConceptSummary).ToList();
    }

    [HttpPost("reset")]
    public async Task<ActionResult> DeleteAllConcepts()
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var stages = await _context.ConceptStages.Include(s => s.Dependencies).ToListAsync();
        foreach (var stage in stages)
        {
            stage.Dependencies.Clear();
        }

        _context.ConceptStages.RemoveRange(_context.ConceptStages);
        _context.Concepts.RemoveRange(_context.Concepts);
        await _context.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ConceptSummaryDto>> GetConcept(int id)
    {
        var concepts = await _graphService.LoadConceptGraphAsync();
        var concept = concepts.FirstOrDefault(candidate => candidate.Id == id);

        if (concept is null)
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

        var name = request.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return BadRequest("Concept name is required.");
        }

        var now = DateTime.UtcNow;
        var concept = new Concept
        {
            Name = name,
            Description = request.Description.Trim(),
            CreatedAt = now,
            UpdatedAt = now,
        };

        _context.Concepts.Add(concept);
        await _context.SaveChangesAsync();

        var concepts = await _graphService.LoadConceptGraphAsync();
        var createdConcept = concepts.First(candidate => candidate.Id == concept.Id);
        return CreatedAtAction(nameof(GetConcept), new { id = concept.Id }, MapConceptSummary(createdConcept));
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<ConceptSummaryDto>> UpdateConcept(int id, CreateOrUpdateConceptRequest request)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var concept = await _context.Concepts.FirstOrDefaultAsync(candidate => candidate.Id == id);
        if (concept is null)
        {
            return NotFound();
        }

        var name = request.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return BadRequest("Concept name is required.");
        }

        concept.Name = name;
        concept.Description = request.Description.Trim();
        concept.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return await GetConceptSummaryResult(id);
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
        if (concept is null)
        {
            return NotFound();
        }

        _context.Concepts.Remove(concept);
        await _context.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("{id}/stages")]
    public async Task<ActionResult<ConceptSummaryDto>> CreateStage(int id, CreateOrUpdateStageRequest request)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var concept = await _context.Concepts.FindAsync(id);
        if (concept is null)
        {
            return NotFound();
        }

        var name = request.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return BadRequest("Stage name is required.");
        }

        var now = DateTime.UtcNow;
        _context.ConceptStages.Add(new ConceptStage
        {
            ConceptId = concept.Id,
            Name = name,
            Description = request.Description.Trim(),
            CreatedAt = now,
            UpdatedAt = now,
        });

        concept.UpdatedAt = now;
        await _context.SaveChangesAsync();

        return await GetConceptSummaryResult(id);
    }

    [HttpPut("/api/stages/{id}")]
    public async Task<ActionResult<ConceptSummaryDto>> UpdateStage(int id, CreateOrUpdateStageRequest request)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var stage = await _context.ConceptStages.Include(candidate => candidate.Concept)
            .FirstOrDefaultAsync(candidate => candidate.Id == id);
        if (stage is null)
        {
            return NotFound();
        }

        var name = request.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return BadRequest("Stage name is required.");
        }

        stage.Name = name;
        stage.Description = request.Description.Trim();
        stage.UpdatedAt = DateTime.UtcNow;
        stage.Concept.UpdatedAt = stage.UpdatedAt;
        await _context.SaveChangesAsync();

        return await GetConceptSummaryResult(stage.ConceptId);
    }

    [HttpDelete("/api/stages/{id}")]
    public async Task<ActionResult<ConceptSummaryDto>> DeleteStage(int id)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var stage = await _context.ConceptStages.Include(candidate => candidate.Concept)
            .FirstOrDefaultAsync(candidate => candidate.Id == id);
        if (stage is null)
        {
            return NotFound();
        }

        var conceptId = stage.ConceptId;
        stage.Concept.UpdatedAt = DateTime.UtcNow;
        _context.ConceptStages.Remove(stage);
        await _context.SaveChangesAsync();

        return await GetConceptSummaryResult(conceptId);
    }

    [HttpPost("/api/stages/{id}/dependencies/{dependencyStageId}")]
    public async Task<ActionResult<ConceptSummaryDto>> AddStageDependency(int id, int dependencyStageId)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        if (id == dependencyStageId)
        {
            return BadRequest("A stage cannot depend on itself.");
        }

        var stage = await _context.ConceptStages
            .Include(candidate => candidate.Concept)
            .Include(candidate => candidate.Dependencies)
            .FirstOrDefaultAsync(candidate => candidate.Id == id);
        var dependencyStage = await _context.ConceptStages
            .Include(candidate => candidate.Concept)
            .FirstOrDefaultAsync(candidate => candidate.Id == dependencyStageId);

        if (stage is null || dependencyStage is null)
        {
            return NotFound();
        }

        if (await _graphService.WouldCreateCycleAsync(id, dependencyStageId))
        {
            return BadRequest("That dependency would create a cycle.");
        }

        if (!stage.Dependencies.Any(candidate => candidate.Id == dependencyStageId))
        {
            stage.Dependencies.Add(dependencyStage);
            stage.UpdatedAt = DateTime.UtcNow;
            stage.Concept.UpdatedAt = stage.UpdatedAt;
            await _context.SaveChangesAsync();
        }

        return await GetConceptSummaryResult(stage.ConceptId);
    }

    [HttpDelete("/api/stages/{id}/dependencies/{dependencyStageId}")]
    public async Task<ActionResult<ConceptSummaryDto>> RemoveStageDependency(int id, int dependencyStageId)
    {
        var authResult = RequireAdminKey();
        if (authResult is not null)
        {
            return authResult;
        }

        var stage = await _context.ConceptStages
            .Include(candidate => candidate.Concept)
            .Include(candidate => candidate.Dependencies)
            .FirstOrDefaultAsync(candidate => candidate.Id == id);
        if (stage is null)
        {
            return NotFound();
        }

        var dependency = stage.Dependencies.FirstOrDefault(candidate => candidate.Id == dependencyStageId);
        if (dependency is null)
        {
            return NotFound();
        }

        stage.Dependencies.Remove(dependency);
        stage.UpdatedAt = DateTime.UtcNow;
        stage.Concept.UpdatedAt = stage.UpdatedAt;
        await _context.SaveChangesAsync();

        return await GetConceptSummaryResult(stage.ConceptId);
    }

    [HttpGet("{id}/prerequisites")]
    public async Task<ActionResult<ConceptPrerequisitesDto>> GetConceptPrerequisites(int id)
    {
        var concepts = await _graphService.LoadConceptGraphAsync();
        var concept = concepts.FirstOrDefault(candidate => candidate.Id == id);
        if (concept is null)
        {
            return NotFound();
        }

        var stagesById = concepts
            .SelectMany(candidate => candidate.Stages)
            .ToDictionary(stage => stage.Id);

        var ordered = new List<ConceptStage>();
        var visited = new HashSet<int>();
        foreach (var stage in concept.Stages.OrderBy(candidate => candidate.Name))
        {
            foreach (var prerequisite in StageGraphService.CollectOrderedPrerequisites(
                         stage,
                         stagesById,
                         dependencyStage => dependencyStage.ConceptId != concept.Id))
            {
                if (visited.Add(prerequisite.Id))
                {
                    ordered.Add(prerequisite);
                }
            }
        }

        return new ConceptPrerequisitesDto(
            concept.Id,
            concept.Name,
            concept.Description,
            concept.Stages.OrderBy(candidate => candidate.Name).Select(MapStageSummary).ToList(),
            ordered.Select(MapStageReference).ToList());
    }

    [HttpGet("/api/stages/{id}/prerequisites")]
    public async Task<ActionResult<StagePrerequisitesDto>> GetStagePrerequisites(int id)
    {
        var stages = await _graphService.LoadStageGraphAsync();
        var stagesById = stages.ToDictionary(stage => stage.Id);
        if (!stagesById.TryGetValue(id, out var stage))
        {
            return NotFound();
        }

        var ordered = StageGraphService.CollectOrderedPrerequisites(stage, stagesById);
        return new StagePrerequisitesDto(
            stage.Id,
            stage.ConceptId,
            stage.Concept.Name,
            stage.Name,
            stage.Description,
            ordered.Select(MapStageReference).ToList());
    }

    [HttpGet("/api/stages/graph")]
    public async Task<ActionResult<IEnumerable<StageSummaryDto>>> GetStageGraph()
    {
        var stages = await _graphService.LoadStageGraphAsync();
        return stages.Select(MapStageSummary).ToList();
    }

    private async Task<ActionResult<ConceptSummaryDto>> GetConceptSummaryResult(int conceptId)
    {
        var concepts = await _graphService.LoadConceptGraphAsync();
        var concept = concepts.FirstOrDefault(candidate => candidate.Id == conceptId);
        return concept is null ? NotFound() : Ok(MapConceptSummary(concept));
    }

    private static ConceptSummaryDto MapConceptSummary(Concept concept)
    {
        var conceptDependencies = concept.Stages
            .SelectMany(stage => stage.Dependencies)
            .Where(dependencyStage => dependencyStage.ConceptId != concept.Id)
            .GroupBy(dependencyStage => dependencyStage.ConceptId)
            .Select(group => group.First().Concept)
            .OrderBy(dependencyConcept => dependencyConcept.Name)
            .Select(MapDependency)
            .ToList();

        return new ConceptSummaryDto(
            concept.Id,
            concept.Name,
            concept.Description,
            concept.CreatedAt,
            concept.UpdatedAt,
            conceptDependencies,
            concept.Stages.OrderBy(stage => stage.Name).Select(MapStageSummary).ToList());
    }

    private static StageSummaryDto MapStageSummary(ConceptStage stage)
    {
        return new StageSummaryDto(
            stage.Id,
            stage.ConceptId,
            stage.Concept.Name,
            stage.Name,
            stage.Description,
            stage.CreatedAt,
            stage.UpdatedAt,
            stage.Dependencies
                .OrderBy(candidate => candidate.Concept.Name)
                .ThenBy(candidate => candidate.Name)
                .Select(MapStageReference)
                .ToList());
    }

    private static DependencyDto MapDependency(Concept concept)
    {
        return new DependencyDto(concept.Id, concept.Name);
    }

    private static StageReferenceDto MapStageReference(ConceptStage stage)
    {
        return new StageReferenceDto(stage.Id, stage.ConceptId, stage.Concept.Name, stage.Name);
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
}

public record CreateOrUpdateConceptRequest(string Name, string Description);

public record CreateOrUpdateStageRequest(string Name, string Description);

public record DependencyDto(int Id, string Name);

public record StageReferenceDto(int Id, int ConceptId, string ConceptName, string Name);

public record StageSummaryDto(
    int Id,
    int ConceptId,
    string ConceptName,
    string Name,
    string Description,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<StageReferenceDto> Dependencies);

public record ConceptSummaryDto(
    int Id,
    string Name,
    string Description,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<DependencyDto> Dependencies,
    IReadOnlyList<StageSummaryDto> Stages);

public record ConceptPrerequisitesDto(
    int Id,
    string Name,
    string Description,
    IReadOnlyList<StageSummaryDto> Stages,
    IReadOnlyList<StageReferenceDto> OrderedPrerequisites);

public record StagePrerequisitesDto(
    int Id,
    int ConceptId,
    string ConceptName,
    string Name,
    string Description,
    IReadOnlyList<StageReferenceDto> OrderedPrerequisites);
