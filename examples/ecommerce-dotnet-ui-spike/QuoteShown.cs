namespace MyCompany.ECommerce.Sales.UiSpike;

/// <summary>A row of the quotes the cart page shows; Playwright fills it through setters.</summary>
internal sealed class QuoteShown
{
    public string ProductId { get; set; } = "";
    public int Amount { get; set; }
    public decimal Price { get; set; }
    public string CurrencyCode { get; set; } = "";
}
