using Microsoft.EntityFrameworkCore;

namespace Quarky;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions options): base(options) { }
    public DbSet<Note> Notes => Set<Note>();
    public DbSet<Concept> Concepts => Set<Concept>();
    public DbSet<ConceptStage> ConceptStages => Set<ConceptStage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Concept>()
            .HasMany(c => c.Stages)
            .WithOne(s => s.Concept)
            .HasForeignKey(s => s.ConceptId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ConceptStage>()
            .HasMany(s => s.Dependencies)
            .WithMany()
            .UsingEntity(j => j.ToTable("ConceptStageDependencies"));
    }
}
