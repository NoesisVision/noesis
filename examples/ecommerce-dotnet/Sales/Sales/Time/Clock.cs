using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Time;

[Layer("Domain")]
[Provider]
public interface Clock
{
    DateTime Now();
}
