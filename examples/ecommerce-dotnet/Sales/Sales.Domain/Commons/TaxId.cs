using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Commons;

[ValueObject]
public readonly record struct TaxId(string Value) : ValueObject<string>;
