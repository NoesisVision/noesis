using FluentValidation;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Query]
internal sealed record GetOffer(OrderId OrderId, Currency Currency) : Query
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<GetOffer>
    {
        public Validator() => RuleFor(query => query.OrderId).NotEmpty();
    }
}
