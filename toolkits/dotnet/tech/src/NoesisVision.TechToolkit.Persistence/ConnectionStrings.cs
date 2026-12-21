using System.ComponentModel.DataAnnotations;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence;

[ValueObject]
public sealed class ConnectionStrings
{
    public const string SectionName = "ConnectionStrings";

    [Required(ErrorMessage = "ConnectionStrings:Database is a secret and has no default. Provide it with user secrets, " +
                             "the environment variable ConnectionStrings__Database or a secret file of that name.")]
    public required string Database { get; init; }

    /// <summary>
    /// Optional. Lets migrations use a role with DDL rights, so that the application's role needs none. When not set,
    /// use <see cref="Database"/>.
    /// </summary>
    public string? Migrations { get; init; }
}
