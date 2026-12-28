namespace MyCompany.ECommerce.Sales.Pricing;

/// <summary>The client adds a product to the cart or the order first.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class OfferWithoutProducts() : FixableDomainError(
    "An offer has at least one product.",
    code: "offer-without-products");
