using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Commons;

[Layer("Domain")]
[ValueObject]
public readonly record struct TaxId(string Value) : ValueObject<string>;
