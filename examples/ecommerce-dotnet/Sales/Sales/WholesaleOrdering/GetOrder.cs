using FluentValidation;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Query]
public readonly record struct GetOrder(OrderId OrderId) : Query
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<GetOrder>
    {
        public Validator() => RuleFor(query => query.OrderId).NotEmpty();
    }
}
