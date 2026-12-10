using NoesisVision.Annotations.Infrastructure;

// No reference and no building block: a deployable unit is written even when it contains no module.
[assembly: DeployableUnit("Unit without modules")]

namespace CSharpSyntax.UnitWithoutModules;

public class ClassInUnitWithoutModules;
