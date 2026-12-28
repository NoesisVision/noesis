using FluentValidation;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
internal sealed record AddToOrder(
    OrderId OrderId,
    ProductId ProductId,
    int Amount,
    AmountUnit Unit) : Command
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<AddToOrder>
    {
        public Validator()
        {
            RuleFor(command => command.OrderId).NotEmpty();
            RuleFor(command => command.ProductId).NotEmpty();
        }
    }
}
