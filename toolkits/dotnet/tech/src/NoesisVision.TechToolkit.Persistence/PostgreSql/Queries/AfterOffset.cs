using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still lock its rows.</summary>
[ValueObject]
public class AfterOffset<TRow> : Query<TRow>
{
    internal AfterOffset(string text) : base(text) { }

    public AfterLock<TRow> ForUpdate() => new($"{Text}\nfor update");

    public AfterLock<TRow> ForNoKeyUpdate() => new($"{Text}\nfor no key update");

    public AfterLock<TRow> ForShare() => new($"{Text}\nfor share");

    public AfterLock<TRow> ForKeyShare() => new($"{Text}\nfor key share");
}
