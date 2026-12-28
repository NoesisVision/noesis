namespace MyCompany.ECommerce.Sales;

[Layer("Application")]
[ValueObject]
internal static class InputLimits
{
    public const int Products = 200;
    public const int NameLength = 200;
}
