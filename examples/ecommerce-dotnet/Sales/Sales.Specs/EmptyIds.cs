using System.Text.Json;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using NoesisVision.TechToolkit;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs;

/// <summary>
/// An id is never <see cref="Guid.Empty"/>: making one of it breaks a rule of the domain, whether a constructor, a
/// <c>with</c> or JSON gives the value.
/// </summary>
public sealed class EmptyIds
{
    [Fact]
    public void ClientIdIsNeverEmpty() => Assert.Throws<DomainError>(() => new ClientId(Guid.Empty));

    [Fact]
    public void OrderIdIsNeverEmpty() => Assert.Throws<DomainError>(() => new OrderId(Guid.Empty));

    [Fact]
    public void OrderNoteIdIsNeverEmpty() => Assert.Throws<DomainError>(() => new OrderNoteId(Guid.Empty));

    [Fact]
    public void ProductIdIsNeverEmpty() => Assert.Throws<DomainError>(() => new ProductId(Guid.Empty));

    [Fact]
    public void IdCopiedWithAnEmptyValueIsRefused() =>
        Assert.Throws<DomainError>(() => OrderId.New() with { Value = Guid.Empty });

    [Fact]
    public void IdReadFromJsonWithAnEmptyValueIsRefused() => Assert.IsType<DomainError>(Assert.Throws<JsonException>(() =>
        JsonSerializer.Deserialize<OrderId>($"\"{Guid.Empty}\"", SalesJson.Options)).InnerException);
}
