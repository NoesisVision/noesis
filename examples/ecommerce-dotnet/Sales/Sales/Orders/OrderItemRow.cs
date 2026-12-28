using NodaTime;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>No agreed price: the last three are null. A price without an expiry date is final.</summary>
[Layer("Adapters")]
[Dto]
internal sealed record OrderItemRow(
    Guid ProductId,
    string Unit,
    int Amount,
    decimal? AgreedPrice = null,
    string? AgreedCurrency = null,
    Instant? AgreementExpiresOn = null);
