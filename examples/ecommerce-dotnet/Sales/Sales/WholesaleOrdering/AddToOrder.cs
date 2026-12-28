using FluentValidation;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
public readonly record struct AddToOrder(
    OrderId OrderId,
    ProductId ProductId,
    int Amount,
    AmountUnit Unit)
    : Command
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
