using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>The levels of the toolkit's drivers, as failures name them.</summary>
[ValueObject]
public static class DriverLevel
{
    public const string BuildingBlock = "building block";
    public const string ApplicationService = "application service";
    public const string Api = "API";
    public const string Ui = "UI";
}
