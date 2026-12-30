using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

/// <summary>Whether it is worth repeating work that failed, without a change by a person.</summary>
[ValueObject]
public enum Retry
{
    /// <summary>Nobody knows. Repeat the work a few times at most.</summary>
    Unknown,

    /// <summary>The cause can pass by itself, and nothing has taken effect. Repeat the whole work, and limit the attempts.</summary>
    Later,

    /// <summary>The work may or may not have taken effect. Repeat it only if doing it twice is the same as doing it once.</summary>
    OnlyIfIdempotent,

    /// <summary>The work fails again until a person changes the data, the code or the request.</summary>
    Never
}
