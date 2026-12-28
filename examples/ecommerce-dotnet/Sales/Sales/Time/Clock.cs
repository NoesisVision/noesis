using NodaTime;

namespace MyCompany.ECommerce.Sales.Time;

[Layer("Domain")]
[Provider]
internal interface Clock
{
    Instant Now();
}
