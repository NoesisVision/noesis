using System.Diagnostics.CodeAnalysis;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [Entity]
    public class Item(ProductAmount productAmount, Order.PriceAgreement priceAgreement)
    {
        public ProductUnit Id => ProductAmount.ProductUnit;
        public ProductAmount ProductAmount { get; private set; } = productAmount;
        public PriceAgreement PriceAgreement { get; private set; } = priceAgreement;

        public static Item For(ProductAmount productAmount) => new(productAmount, new NoAgreement());

        internal void Increase(ProductAmount by) => ProductAmount += by;

        internal void Set(PriceAgreement priceAgreement) => PriceAgreement = priceAgreement;
    }
}
