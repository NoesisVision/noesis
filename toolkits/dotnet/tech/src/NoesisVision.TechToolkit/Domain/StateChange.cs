using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>
/// A change of the state of an aggregate or a entity, made by one of its behaviors.
/// </summary>
[Event]
public interface StateChange;
