using FluentValidation;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Query]
public readonly record struct GetOffer(OrderId OrderId, Currency Currency) : Query
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<GetOffer>
    {
        public Validator()
        {
            RuleFor(query => query.OrderId).NotEmpty();
        }
    }
}
