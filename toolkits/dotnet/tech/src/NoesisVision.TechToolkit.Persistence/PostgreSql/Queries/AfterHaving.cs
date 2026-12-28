using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still have a <c>window</c> clause.</summary>
[ValueObject]
public class AfterHaving<TRow> : AfterWindow<TRow>
{
    internal AfterHaving(string text) : base(text) { }

    public AfterWindow<TRow> Window(NamedWindow window, params NamedWindow[] windows) =>
        new($"{Text}\nwindow {string.Join(", ", windows.Prepend(window).Select(each => each.Declaration))}");
}
