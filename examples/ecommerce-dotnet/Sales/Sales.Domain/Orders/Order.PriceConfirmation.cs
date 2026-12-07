using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [DddValueObject]
    public readonly union PriceConfirmation(TemporaryConfirmation, FinalConfirmation)
    {
        public PriceAgreement AgreementFor(Money price) => this switch
        {
            TemporaryConfirmation temporary => new TemporaryAgreement(price, temporary.ExpiresOn),
            FinalConfirmation => new FinalAgreement(price),
        };
    }

    [DddValueObject]
    public record TemporaryConfirmation(DateTime ExpiresOn);

    [DddValueObject]
    public record FinalConfirmation;
}
