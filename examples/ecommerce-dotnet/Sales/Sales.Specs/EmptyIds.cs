using System.Text.Json;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs;

/// <summary>
/// An id is never <see cref="Guid.Empty"/>: making one of it breaks a rule of the domain, whether a constructor, a
/// <c>with</c> or JSON gives the value.
/// </summary>
public sealed class EmptyIds
{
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
        JsonSerializer.Deserialize<OrderId>($"\"{Guid.Empty}\"", SalesJson.Options)).InnerException);
}
