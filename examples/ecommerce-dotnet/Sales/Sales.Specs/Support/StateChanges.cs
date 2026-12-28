namespace MyCompany.ECommerce.Sales.Specs.Support;

internal static class StateChanges
{
    public static IEnumerable<string> GetCaseNames<TUnion>() => typeof(TUnion)
        .GetConstructors()
        .Where(constructor => constructor.GetParameters().Length == 1)
        .Select(constructor => constructor.GetParameters()[0].ParameterType.Name)
        .Order();
}
