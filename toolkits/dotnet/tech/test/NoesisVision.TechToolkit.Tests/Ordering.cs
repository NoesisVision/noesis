namespace NoesisVision.TechToolkit.Tests;

/// <summary>An application service with two behaviors, each with a dependency of its own.</summary>
public static class Ordering
{
    public static UseCase<PlaceOrder, OrderPlaced> Place(Stock stock) => command =>
        stock.Has(command.Product) ? Task.FromResult(new OrderPlaced(command.Product)) : throw new OutOfStock(command.Product);

    public static UseCase<CancelOrder, OrderCancelled> Cancel(Archive archive) => command =>
        Task.FromResult(new OrderCancelled(archive.Keep(command.Product)));

    public static UseCase<ReturnOrder, OrderPlaced> Return() => command =>
        command.Product == "glue" ? throw new NotInStock() : throw new InvalidOperationException("The till is closed.");

    /// <summary>No use case: not registered.</summary>
    public static int Count() => 0;
}
