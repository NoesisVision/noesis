namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[ValueObject]
internal sealed class OfferWithoutProducts() : FixableDomainError(
    "An offer has at least one product.",
    code: "offer-without-products");
