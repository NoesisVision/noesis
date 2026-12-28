using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Clients;

[Layer("Domain")]
[ValueObject]
public enum ClientStatus
{
    Normal,
    Vip
}
