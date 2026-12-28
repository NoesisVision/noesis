using MyCompany.ECommerce.Sales.Commons;
using NodaTime;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class Order
{
    [ValueObject]
    public readonly union PriceAgreement(NoAgreement, TemporaryAgreement, FinalAgreement)
    {
        public Money? Price => this switch
        {
            NoAgreement => null,
            TemporaryAgreement temporary => temporary.Price,
            FinalAgreement final => final.Price,
        };

        public bool CanChangePrice() => this switch
        {
            NoAgreement => true,
            TemporaryAgreement => true,
            FinalAgreement => false,
        };

        public bool IsValidOn(Instant date) => this switch
        {
            NoAgreement => false,
            TemporaryAgreement temporary => temporary.ExpiresOn >= date,
            FinalAgreement => true,
        };
    }

    [ValueObject]
    public sealed record NoAgreement;

    [ValueObject]
    public sealed record TemporaryAgreement(Money Price, Instant ExpiresOn);

    [ValueObject]
    public sealed record FinalAgreement(Money Price);
}
