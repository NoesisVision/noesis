namespace MyCompany.ECommerce.Sales.Commons;

[Layer("Domain")]
[ValueObject]
internal enum Currency
{
    [StoredAs("PLN")] PLN,
    [StoredAs("USD")] USD,
    [StoredAs("EUR")] EUR
}
