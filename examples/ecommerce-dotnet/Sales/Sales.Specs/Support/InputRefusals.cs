using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// A refused input as every level names it: the application service level names a member as C# does,
/// <c>CartItems[0].ProductId</c>, and the API level as the client sent it, <c>cartItems[0].productId</c>.
/// </summary>
internal static class InputRefusals
{
    public static bool IsOnlyAbout(this InputValidationException refusal, string member) =>
        refusal.Errors.Keys.SingleOrDefault()?.Equals(member, StringComparison.OrdinalIgnoreCase) == true;
}
