using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
internal sealed record OrderItemDto(
    ProductId ProductId,
    int Amount,
    AmountUnit Unit,
    Money? AgreedPrice);
