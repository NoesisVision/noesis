using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.SalesChannels;

[Layer("Domain")]
[ValueObject]
public enum SalesChannel
{
    OnlineSale,
    Wholesale
}
