using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [ValueObject]
    public readonly union PriceAgreement(NoAgreement, TemporaryAgreement, FinalAgreement)
    {
        public bool CanChangePrice() => this switch
        {
            NoAgreement => true,
            TemporaryAgreement => true,
            FinalAgreement => false,
        };

        public Money? Price => this switch
        {
            NoAgreement => null,
            TemporaryAgreement temporary => temporary.Price,
            FinalAgreement final => final.Price,
        };

        public bool IsValidOn(DateTime date) => this switch
        {
            NoAgreement => false,
            TemporaryAgreement temporary => temporary.ExpiresOn >= date,
            FinalAgreement => true,
        };
    }

    [ValueObject]
    public record NoAgreement;

    [ValueObject]
    public record TemporaryAgreement(Money Price, DateTime ExpiresOn);

    [ValueObject]
    public record FinalAgreement(Money Price);
}
