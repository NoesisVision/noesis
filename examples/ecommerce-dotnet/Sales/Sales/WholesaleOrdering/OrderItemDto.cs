using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
public readonly record struct OrderItemDto(
    ProductId ProductId,
    int Amount,
    AmountUnit Unit,
    Money? AgreedPrice);
