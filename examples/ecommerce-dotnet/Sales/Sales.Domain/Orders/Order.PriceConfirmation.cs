using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [ValueObject]
    public readonly union PriceConfirmation(TemporaryConfirmation, FinalConfirmation)
    {
        public PriceAgreement AgreementFor(Money price) => this switch
        {
            TemporaryConfirmation temporary => new TemporaryAgreement(price, temporary.ExpiresOn),
            FinalConfirmation => new FinalAgreement(price),
        };
    }

    [ValueObject]
    public record TemporaryConfirmation(DateTime ExpiresOn);

    [ValueObject]
    public record FinalConfirmation;
}
