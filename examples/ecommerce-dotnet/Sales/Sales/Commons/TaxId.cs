using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Commons;

[Layer("Domain")]
[ValueObject]
internal readonly record struct TaxId : ValueObject<string>
{
    public string Value
    {
        get;
        init => field = IsLettersAndDigits(value)
            ? value
            : throw new FixableDomainError("A tax id consists of letters and digits only.", code: "malformed-tax-id");
    }

    public TaxId(string value) => Value = value;

    public static bool TryParse(string? text, out TaxId id) => ValueObjects.TryParse<TaxId, string>(text, out id);

    private static bool IsLettersAndDigits(string? value) => !string.IsNullOrEmpty(value) && value.All(char.IsAsciiLetterOrDigit);
}
