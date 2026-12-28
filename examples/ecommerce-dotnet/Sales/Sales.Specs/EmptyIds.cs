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
    public void ClientIdIsNeverEmpty() => Assert.Throws<FixableDomainError>(() => new ClientId(Guid.Empty));

    [Fact]
    public void OrderIdIsNeverEmpty() => Assert.Throws<FixableDomainError>(() => new OrderId(Guid.Empty));

    [Fact]
    public void OrderNoteIdIsNeverEmpty() => Assert.Throws<FixableDomainError>(() => new OrderNoteId(Guid.Empty));

    [Fact]
    public void ProductIdIsNeverEmpty() => Assert.Throws<FixableDomainError>(() => new ProductId(Guid.Empty));

    [Fact]
    public void IdCopiedWithAnEmptyValueIsRefused() =>
        Assert.Throws<FixableDomainError>(() => OrderId.New() with { Value = Guid.Empty });

    [Fact]
    public void IdReadFromJsonWithAnEmptyValueIsRefused() => Assert.IsType<FixableDomainError>(Assert.Throws<JsonException>(() =>
        JsonSerializer.Deserialize<OrderId>($"\"{Guid.Empty}\"", JsonOptions)).InnerException);
}
