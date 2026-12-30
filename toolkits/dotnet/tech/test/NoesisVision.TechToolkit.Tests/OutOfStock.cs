namespace NoesisVision.TechToolkit.Tests;

public sealed class OutOfStock(string product) : OperationRefusedError($"{product} is out of stock.", code: "out-of-stock");
