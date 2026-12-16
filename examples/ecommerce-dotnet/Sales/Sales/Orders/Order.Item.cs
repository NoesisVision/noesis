using System.Diagnostics.CodeAnalysis;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [Entity]
    public class Item(ProductAmount productAmount, Order.PriceAgreement priceAgreement) : IEquatable<Item>
    {
        public ProductUnit Id => ProductAmount.ProductUnit;
        public ProductAmount ProductAmount { get; private set; } = productAmount;
        public PriceAgreement PriceAgreement { get; private set; } = priceAgreement;

        public static Item For(ProductAmount productAmount) => new(productAmount, new NoAgreement());

        internal void Add(ProductAmount productAmount)
        {
            ProductAmount += productAmount;
            PriceAgreement = new NoAgreement();
        }

        internal void ConfirmPrice(Money price, DateTime agreementExpiresOn) =>
            PriceAgreement = new TemporaryAgreement(price, agreementExpiresOn);

        public bool Equals(Item? other) => other is not null && Id.Equals(other.Id);

        public bool HasSameDataAs(Item other) =>
            ProductAmount.Equals(other.ProductAmount) &&
            PriceAgreement.Equals(other.PriceAgreement);
    }
}
