using System.Reflection;
using NoesisVision.Annotations.Logical;

[assembly: Layer("Adapters")]

namespace MyCompany.ECommerce.Sales;

public static class SalesAdaptersLayerInfo
{
    public static Assembly Assembly => typeof(SalesAdaptersLayerInfo).Assembly;
}
