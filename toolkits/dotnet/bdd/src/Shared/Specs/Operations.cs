using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Operations;

namespace NoesisVision.BddToolkit.Shared.Specs;

internal static class Operations
{
    /// <summary>The value under its conversions and delegate creations.</summary>
    public static IOperation? Unwrap(IOperation? operation)
    {
        while (true)
        {
            switch (operation)
            {
                case IConversionOperation conversion:
                    operation = conversion.Operand;
                    break;
                case IDelegateCreationOperation creation:
                    operation = creation.Target;
                    break;
                default:
                    return operation;
            }
        }
    }
}
