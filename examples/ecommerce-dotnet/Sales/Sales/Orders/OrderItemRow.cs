using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>No agreed price: the last three are null. A price without an expiry date is final.</summary>
[Layer("Adapters")]
[Dto]
public sealed record OrderItemRow(
    Guid ProductId,
    string Unit,
    int Amount,
    decimal? AgreedPrice = null,
    string? AgreedCurrency = null,
    DateTime? AgreementExpiresOn = null);
