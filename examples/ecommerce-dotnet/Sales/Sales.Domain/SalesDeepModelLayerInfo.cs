using System.Reflection;
using System.Runtime.CompilerServices;
using NoesisVision.Annotations.Logical;

[assembly: InternalsVisibleTo("MyCompany.ECommerce.Monolith.Startup")]
[assembly: InternalsVisibleTo("MyCompany.ECommerce.Sales.IntegrationTests")]
[assembly: Layer("Domain")]

namespace MyCompany.ECommerce.Sales;

public static class SalesDeepModelLayerInfo
{
    public static Assembly Assembly => typeof(SalesDeepModelLayerInfo).Assembly;
}