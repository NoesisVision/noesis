using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public static class TwoPlacings
{
    public static UseCase<PlaceOrder, OrderPlaced> Place() => command => Task.FromResult(new OrderPlaced(command.Product));

    public static UseCase<PlaceOrder, OrderCancelled> PlaceAndCancel() => command => Task.FromResult(new OrderCancelled(command.Product));
}
