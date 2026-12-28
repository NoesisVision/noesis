using FluentValidation;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Query]
internal sealed record GetOrder(OrderId OrderId) : Query
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<GetOrder>
    {
        public Validator() => RuleFor(query => query.OrderId).NotEmpty();
    }
}
