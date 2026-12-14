using System.Text.Json.Serialization;

namespace Noesis.Parser.Model;

/// <summary>The kind of a rule, written as the system model writes it.</summary>
public enum SpecRuleKind
{
    Validation,
    [JsonStringEnumMemberName("state_change")]
    StateChange,
    Post,
    Computation,
    Coordination,
    Configuration,
}
