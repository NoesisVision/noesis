using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
internal sealed record OrderItemDto(
    ProductId ProductId,
    int Amount,
    AmountUnit Unit,
    Money? AgreedPrice)
{
    public static OrderItemDto From(OrderItemDetails item) => new(
        item.ProductAmount.ProductId,
        item.ProductAmount.Amount.Value,
        item.ProductAmount.Amount.Unit,
        item.PriceAgreement.Price);
}
