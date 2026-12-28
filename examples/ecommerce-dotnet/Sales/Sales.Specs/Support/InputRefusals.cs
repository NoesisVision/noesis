using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal static class InputRefusals
{
    public static bool IsOnlyAbout(this InputValidationException refusal, string member) =>
        refusal.Errors.Keys.SingleOrDefault()?.Equals(member, StringComparison.OrdinalIgnoreCase) == true;
}
