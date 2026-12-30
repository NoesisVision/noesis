using System.Text.Json;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.TechToolkit.Json;

namespace MyCompany.ECommerce.Sales.Specs;

public sealed class EmptyIds
{
    private static readonly JsonSerializerOptions JsonOptions = new() { Converters = { new ValueObjectJsonConverterFactory() } };

    [Fact]
    public void ClientIdIsNeverEmpty() => Assert.Throws<InvalidValueError>(() => new ClientId(Guid.Empty));

    [Fact]
    public void OrderIdIsNeverEmpty() => Assert.Throws<InvalidValueError>(() => new OrderId(Guid.Empty));

    [Fact]
    public void OrderNoteIdIsNeverEmpty() => Assert.Throws<InvalidValueError>(() => new OrderNoteId(Guid.Empty));

    [Fact]
    public void ProductIdIsNeverEmpty() => Assert.Throws<InvalidValueError>(() => new ProductId(Guid.Empty));

    [Fact]
    public void IdCopiedWithAnEmptyValueIsRefused() =>
        Assert.Throws<InvalidValueError>(() => OrderId.New() with { Value = Guid.Empty });

    [Fact]
    public void IdReadFromJsonWithAnEmptyValueIsRefused() => Assert.IsType<InvalidValueError>(Assert.Throws<JsonException>(() =>
        JsonSerializer.Deserialize<OrderId>($"\"{Guid.Empty}\"", JsonOptions)).InnerException);
}
