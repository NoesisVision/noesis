using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A sorted window, which can have a frame.</summary>
[ValueObject]
public sealed class WindowOrder : WindowSpecification
{
    internal WindowOrder(string text) : base(text) { }

    public WindowSpecification RowsBetween(FrameBound start, FrameBound end) => Frame("rows", start, end);

    public WindowSpecification RangeBetween(FrameBound start, FrameBound end) => Frame("range", start, end);

    public WindowSpecification GroupsBetween(FrameBound start, FrameBound end) => Frame("groups", start, end);

    private WindowSpecification Frame(string unit, FrameBound start, FrameBound end) =>
        new($"{Text} {unit} between {start.Text} and {end.Text}");
}
