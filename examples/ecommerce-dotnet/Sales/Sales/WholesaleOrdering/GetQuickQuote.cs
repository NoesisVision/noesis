using FluentValidation;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Query]
internal sealed record GetQuickQuote(
    ClientId ClientId,
    ProductId ProductId,
    int Amount,
    AmountUnit Unit,
    Currency Currency) : Query
{
    [TechnicalService]
    public sealed class Validator : AbstractValidator<GetQuickQuote>
    {
        public Validator()
        {
            RuleFor(query => query.ClientId).NotEmpty();
            RuleFor(query => query.ProductId).NotEmpty();
        }
    }
}
