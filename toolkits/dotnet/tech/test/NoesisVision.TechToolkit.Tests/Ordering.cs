using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public static class Ordering
{
    public static UseCase<PlaceOrder, OrderPlaced> Place(Stock stock) => command =>
        stock.Has(command.Product) ? Task.FromResult(new OrderPlaced(command.Product)) : throw new OutOfStock(command.Product);

    public static UseCase<CancelOrder, OrderCancelled> Cancel(Archive archive) => command =>
        Task.FromResult(new OrderCancelled(archive.Keep(command.Product)));

    public static UseCase<ReturnOrder, OrderPlaced> Return() => command =>
        command.Product == "glue" ? throw new OperationRefusedError("Glue cannot be returned.", code: "return-impossible") : throw new InvalidOperationException("The till is closed.");

    public static int Count() => 0;
}
