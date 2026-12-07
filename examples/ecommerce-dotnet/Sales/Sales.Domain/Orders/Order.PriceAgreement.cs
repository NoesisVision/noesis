using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [DddValueObject]
    public readonly union PriceAgreement(NoAgreement, TemporaryAgreement, FinalAgreement)
    {
        public bool CanChangePrice() => this switch
        {
            NoAgreement => true,
            TemporaryAgreement => true,
            FinalAgreement => false,
        };

        public bool IsValidOn(DateTime date) => this switch
        {
            NoAgreement => false,
            TemporaryAgreement temporary => temporary.ExpiresOn >= date,
            FinalAgreement => true,
        };
    }

    [DddValueObject]
    public record NoAgreement;

    [DddValueObject]
    public record TemporaryAgreement(Money Price, DateTime ExpiresOn);

    [DddValueObject]
    public record FinalAgreement(Money Price);
}
