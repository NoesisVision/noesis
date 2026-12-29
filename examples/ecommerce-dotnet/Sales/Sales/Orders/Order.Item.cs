using MyCompany.ECommerce.Sales.Products;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class Order
{
    [Entity]
    public sealed class Item : Entity<ProductUnit>
    {
        public ProductAmount ProductAmount { get; private set; }
        public PriceAgreement PriceAgreement { get; private set; }

        public Item(ProductAmount productAmount, PriceAgreement priceAgreement)
            : base(productAmount.ProductUnit)
        {
            ProductAmount = productAmount;
            PriceAgreement = priceAgreement;
        }

        public static Item For(ProductAmount productAmount) => new(productAmount, new NoAgreement());

        internal void Increase(ProductAmount by) => ProductAmount += by;

        internal void Set(PriceAgreement priceAgreement) => PriceAgreement = priceAgreement;
    }
}
