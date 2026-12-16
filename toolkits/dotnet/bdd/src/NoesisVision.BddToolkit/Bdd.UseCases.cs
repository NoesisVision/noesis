using NoesisVision.BddToolkit.Grammar;

namespace NoesisVision.BddToolkit;

public static partial class Bdd
{
    /// <summary>
    /// A behavior of an application service: the static method of the service that returns its
    /// use case, as a method group. Assign it to a field typed by the use case's input and
    /// output: <c>Behavior&lt;PlaceOrder, OrderPlaced&gt; PlaceWholesaleOrder =
    /// Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder)</c>.
    /// </summary>
    [Declares(SpecElement.Behavior)]
    public static UseCaseFactory Behavior(Delegate factory) => new(factory.Method);
}
