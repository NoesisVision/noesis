using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Commons;

[DddValueObject]
public readonly record struct TaxId(string Value) : ValueObject<string>;
