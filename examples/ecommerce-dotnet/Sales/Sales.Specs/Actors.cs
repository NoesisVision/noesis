using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs;

/// <summary>
/// The people who run behaviors of Sales. Every manual process takes its actors from here, so
/// an actor is one actor in all the processes it takes part in, not one for each spec class.
/// </summary>
public static class Actors
{
    public static readonly Actor SalesRepresentative = Bdd.Actor();
    public static readonly Actor Client = Bdd.Actor();
}
