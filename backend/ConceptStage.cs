namespace Quarky;

public class ConceptStage
{
    public int Id { get; set; }
    public int ConceptId { get; set; }
    public Concept Concept { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public ICollection<ConceptStage> Dependencies { get; set; } = new List<ConceptStage>();
}
