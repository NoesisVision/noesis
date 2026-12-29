using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Commons;

[Layer("Domain")]
[ValueObject]
internal readonly record struct TaxId : ValueObject<string>
{
    private const int MaxLength = 20;

    public string Value
    {
        get;
        init => field = IsWellFormed(value)
            ? value
            : throw new FixableDomainError($"A tax id consists of at most {MaxLength} letters and digits.", code: "malformed-tax-id");
    }

    public TaxId(string value) => Value = value;

    public static bool TryParse(string? text, out TaxId id) => ValueObjects.TryParse<TaxId, string>(text, out id);

    private static bool IsWellFormed(string? value) =>
        value is { Length: > 0 and <= MaxLength } && value.All(char.IsAsciiLetterOrDigit);

    public override string ToString() => Value;
}
