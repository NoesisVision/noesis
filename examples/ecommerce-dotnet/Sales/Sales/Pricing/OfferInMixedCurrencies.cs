namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[ValueObject]
internal sealed class OfferInMixedCurrencies() : FixableDomainError(
    "All prices of an offer are in the currency of the offer.",
    code: "offer-in-mixed-currencies");
