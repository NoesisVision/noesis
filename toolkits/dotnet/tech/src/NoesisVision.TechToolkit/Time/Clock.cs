using NodaTime;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Time;

/// <summary>Tells the current time.</summary>
[TechnicalService]
public interface Clock
{
    Instant Now();
}
