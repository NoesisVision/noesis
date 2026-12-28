namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[ValueObject]
internal sealed class OfferOutdated() : FixableDomainError("The offer is not at the current prices.", code: "offer-outdated");
