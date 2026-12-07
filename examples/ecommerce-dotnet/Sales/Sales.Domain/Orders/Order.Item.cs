using System.Diagnostics.CodeAnalysis;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    public class Item : IEquatable<Item>
    {
        public ProductUnit Id => ProductAmount.ProductUnit;
        public ProductAmount ProductAmount { get; private set; }
        public PriceAgreement PriceAgreement { get; private set; }

        public Item(ProductAmount productAmount, PriceAgreement priceAgreement)
        {
            ProductAmount = productAmount;
            PriceAgreement = priceAgreement;
        }

        public static Item For(ProductAmount productAmount) => new(productAmount, new NoAgreement());

        public void Add(ProductAmount productAmount)
        {
            ProductAmount += productAmount;
            PriceAgreement = new NoAgreement();
        }

        public void ConfirmPrice(Money price, PriceConfirmation confirmation) =>
            PriceAgreement = confirmation.AgreementFor(price);

        public bool Equals(Item? other) => other is not null && Id.Equals(other.Id);

        public bool HasSameDataAs(Item other) =>
            ProductAmount.Equals(other.ProductAmount) &&
            PriceAgreement.Equals(other.PriceAgreement);
    }
}
