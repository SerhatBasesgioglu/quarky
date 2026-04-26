using System;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Quarky.Migrations
{
    [DbContext(typeof(AppDbContext))]
    [Migration("20260426070000_AddConceptStagesGraph")]
    public class AddConceptStagesGraph : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ConceptStages",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ConceptId = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ConceptStages", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ConceptStages_Concepts_ConceptId",
                        column: x => x.ConceptId,
                        principalTable: "Concepts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ConceptStageDependencies",
                columns: table => new
                {
                    ConceptStageId = table.Column<int>(type: "integer", nullable: false),
                    DependenciesId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ConceptStageDependencies", x => new { x.ConceptStageId, x.DependenciesId });
                    table.ForeignKey(
                        name: "FK_ConceptStageDependencies_ConceptStages_ConceptStageId",
                        column: x => x.ConceptStageId,
                        principalTable: "ConceptStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ConceptStageDependencies_ConceptStages_DependenciesId",
                        column: x => x.DependenciesId,
                        principalTable: "ConceptStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ConceptStages_ConceptId",
                table: "ConceptStages",
                column: "ConceptId");

            migrationBuilder.CreateIndex(
                name: "IX_ConceptStageDependencies_DependenciesId",
                table: "ConceptStageDependencies",
                column: "DependenciesId");

            migrationBuilder.Sql(@"
                INSERT INTO ""ConceptStages"" (""ConceptId"", ""Name"", ""Description"", ""CreatedAt"", ""UpdatedAt"")
                SELECT ""Id"", 'Core', COALESCE(NULLIF(""Description"", ''), 'Default stage migrated from the old concept graph.'), ""CreatedAt"", ""UpdatedAt""
                FROM ""Concepts"";
            ");

            migrationBuilder.Sql(@"
                INSERT INTO ""ConceptStageDependencies"" (""ConceptStageId"", ""DependenciesId"")
                SELECT target_stage.""Id"", dependency_stage.""Id""
                FROM ""ConceptDependencies"" concept_dependency
                JOIN ""ConceptStages"" target_stage ON target_stage.""ConceptId"" = concept_dependency.""ConceptId""
                JOIN ""ConceptStages"" dependency_stage ON dependency_stage.""ConceptId"" = concept_dependency.""DependenciesId"";
            ");

            migrationBuilder.DropTable(name: "ConceptDependencies");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ConceptDependencies",
                columns: table => new
                {
                    ConceptId = table.Column<int>(type: "integer", nullable: false),
                    DependenciesId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ConceptDependencies", x => new { x.ConceptId, x.DependenciesId });
                    table.ForeignKey(
                        name: "FK_ConceptDependencies_Concepts_ConceptId",
                        column: x => x.ConceptId,
                        principalTable: "Concepts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ConceptDependencies_Concepts_DependenciesId",
                        column: x => x.DependenciesId,
                        principalTable: "Concepts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ConceptDependencies_DependenciesId",
                table: "ConceptDependencies",
                column: "DependenciesId");

            migrationBuilder.Sql(@"
                INSERT INTO ""ConceptDependencies"" (""ConceptId"", ""DependenciesId"")
                SELECT DISTINCT source_stage.""ConceptId"", dependency_stage.""ConceptId""
                FROM ""ConceptStageDependencies"" stage_dependency
                JOIN ""ConceptStages"" source_stage ON source_stage.""Id"" = stage_dependency.""ConceptStageId""
                JOIN ""ConceptStages"" dependency_stage ON dependency_stage.""Id"" = stage_dependency.""DependenciesId""
                WHERE source_stage.""ConceptId"" <> dependency_stage.""ConceptId"";
            ");

            migrationBuilder.DropTable(name: "ConceptStageDependencies");
            migrationBuilder.DropTable(name: "ConceptStages");
        }

        protected override void BuildTargetModel(ModelBuilder modelBuilder)
        {
#pragma warning disable 612, 618
            modelBuilder
                .HasAnnotation("ProductVersion", "10.0.7")
                .HasAnnotation("Relational:MaxIdentifierLength", 63);

            NpgsqlModelBuilderExtensions.UseIdentityByDefaultColumns(modelBuilder);

            modelBuilder.Entity("ConceptStageConceptStage", b =>
                {
                    b.Property<int>("ConceptStageId")
                        .HasColumnType("integer");

                    b.Property<int>("DependenciesId")
                        .HasColumnType("integer");

                    b.HasKey("ConceptStageId", "DependenciesId");

                    b.HasIndex("DependenciesId");

                    b.ToTable("ConceptStageDependencies", (string)null);
                });

            modelBuilder.Entity("Quarky.Concept", b =>
                {
                    b.Property<int>("Id")
                        .ValueGeneratedOnAdd()
                        .HasColumnType("integer");

                    NpgsqlPropertyBuilderExtensions.UseIdentityByDefaultColumn(b.Property<int>("Id"));

                    b.Property<DateTime>("CreatedAt")
                        .HasColumnType("timestamp with time zone");

                    b.Property<string>("Description")
                        .IsRequired()
                        .HasColumnType("text");

                    b.Property<string>("Name")
                        .IsRequired()
                        .HasColumnType("text");

                    b.Property<DateTime>("UpdatedAt")
                        .HasColumnType("timestamp with time zone");

                    b.HasKey("Id");

                    b.ToTable("Concepts");
                });

            modelBuilder.Entity("Quarky.ConceptStage", b =>
                {
                    b.Property<int>("Id")
                        .ValueGeneratedOnAdd()
                        .HasColumnType("integer");

                    NpgsqlPropertyBuilderExtensions.UseIdentityByDefaultColumn(b.Property<int>("Id"));

                    b.Property<int>("ConceptId")
                        .HasColumnType("integer");

                    b.Property<DateTime>("CreatedAt")
                        .HasColumnType("timestamp with time zone");

                    b.Property<string>("Description")
                        .IsRequired()
                        .HasColumnType("text");

                    b.Property<string>("Name")
                        .IsRequired()
                        .HasColumnType("text");

                    b.Property<DateTime>("UpdatedAt")
                        .HasColumnType("timestamp with time zone");

                    b.HasKey("Id");

                    b.HasIndex("ConceptId");

                    b.ToTable("ConceptStages");
                });

            modelBuilder.Entity("Quarky.Note", b =>
                {
                    b.Property<int>("Id")
                        .ValueGeneratedOnAdd()
                        .HasColumnType("integer");

                    NpgsqlPropertyBuilderExtensions.UseIdentityByDefaultColumn(b.Property<int>("Id"));

                    b.Property<string>("Content")
                        .IsRequired()
                        .HasColumnType("text");

                    b.Property<DateTime>("CreatedAt")
                        .HasColumnType("timestamp with time zone");

                    b.Property<string>("Title")
                        .IsRequired()
                        .HasColumnType("text");

                    b.HasKey("Id");

                    b.ToTable("Notes");
                });

            modelBuilder.Entity("ConceptStageConceptStage", b =>
                {
                    b.HasOne("Quarky.ConceptStage", null)
                        .WithMany()
                        .HasForeignKey("ConceptStageId")
                        .OnDelete(DeleteBehavior.Cascade)
                        .IsRequired();

                    b.HasOne("Quarky.ConceptStage", null)
                        .WithMany()
                        .HasForeignKey("DependenciesId")
                        .OnDelete(DeleteBehavior.Cascade)
                        .IsRequired();
                });

            modelBuilder.Entity("Quarky.ConceptStage", b =>
                {
                    b.HasOne("Quarky.Concept", "Concept")
                        .WithMany("Stages")
                        .HasForeignKey("ConceptId")
                        .OnDelete(DeleteBehavior.Cascade)
                        .IsRequired();

                    b.Navigation("Concept");
                });

            modelBuilder.Entity("Quarky.Concept", b =>
                {
                    b.Navigation("Stages");
                });
#pragma warning restore 612, 618
        }
    }
}
