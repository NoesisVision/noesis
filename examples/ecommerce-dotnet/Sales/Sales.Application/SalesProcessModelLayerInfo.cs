using System.Reflection;
using NoesisVision.Annotations.Logical;

[assembly: Layer("Application")]

namespace MyCompany.ECommerce.Sales;

public static class SalesProcessModelLayerInfo
{
    public static Assembly Assembly => typeof(SalesProcessModelLayerInfo).Assembly;
}