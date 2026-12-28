using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Commons;

[Layer("Domain")]
[ValueObject]
public readonly record struct TaxId : ValueObject<string>
{
    public string Value
    {
        get;
        init => field = IsLettersAndDigits(value)
            ? value
            : throw new DomainError("A tax id consists of letters and digits only.");
    }

    public TaxId(string value) => Value = value;

    public static bool TryParse(string? text, out TaxId id) => ValueObjects.TryParse<TaxId, string>(text, out id);

    private static bool IsLettersAndDigits(string? value) => !string.IsNullOrEmpty(value) && value.All(char.IsAsciiLetterOrDigit);
}
