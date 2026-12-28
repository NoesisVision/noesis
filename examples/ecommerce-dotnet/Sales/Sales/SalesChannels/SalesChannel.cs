namespace MyCompany.ECommerce.Sales.SalesChannels;

[Layer("Domain")]
[ValueObject]
internal enum SalesChannel
{
    [StoredAs("OnlineSale")] OnlineSale,
    [StoredAs("Wholesale")] Wholesale
}
