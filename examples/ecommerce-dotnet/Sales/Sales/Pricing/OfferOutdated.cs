namespace MyCompany.ECommerce.Sales.Pricing;

/// <summary>The client asks for the current prices and confirms them instead.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class OfferOutdated() : FixableDomainError("The offer is not at the current prices.", code: "offer-outdated");
