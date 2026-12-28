using Microsoft.Playwright;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.OnlineOrdering;
using NoesisVision.BddToolkit;
using Xunit;

namespace MyCompany.ECommerce.Sales.UiSpike;

/// <summary>
/// The application at API level with the cart page, and a browser on it. The UI driver maps the
/// behaviors the page offers.
/// </summary>
public sealed class SalesUi : IAsyncLifetime
{
    private readonly SalesWithCartPage _app = new();
    private IPlaywright? _playwright;
    private IBrowser? _browser;

    public Driver Driver { get; private set; } = null!;

    public async ValueTask InitializeAsync()
    {
        await _app.InitializeAsync();
        var address = _app.CreateClient().BaseAddress!;
        _playwright = await Playwright.CreateAsync();
        _browser = await _playwright.Chromium.LaunchAsync(new() { ExecutablePath = Environment.GetEnvironmentVariable("PLAYWRIGHT_CHROMIUM") });
        var page = await _browser.NewPageAsync(new() { BaseURL = address.ToString() });
        Driver = new UiDriver(page).Map(OnlineOrderingServiceBehaviors.PriceCart, PriceCart);
    }

    /// <summary>
    /// Prices a cart of one item on the page. What the page shows becomes the output; what it does
    /// not show (the day of pricing) cannot, and is left at its default.
    /// </summary>
    private static async Task<CartPriced> PriceCart(IPage page, PriceCart cart, StepContext context)
    {
        var item = cart.CartItems.Single();
        await page.GotoAsync(CartPage.Path);
        await page.GetByLabel("Client").FillAsync(cart.ClientId.Value.ToString());
        await page.GetByLabel("Currency").FillAsync(cart.Currency.ToString());
        await page.GetByLabel("Product").FillAsync(item.ProductId.Value.ToString());
        await page.GetByLabel("Amount").FillAsync(item.Amount.ToString());
        await page.GetByRole(AriaRole.Button, new() { Name = "Price the cart" }).ClickAsync();
        await page.Locator("#quotes tr, #refusal:not(:empty)").First.WaitForAsync();
        var alert = page.GetByRole(AriaRole.Alert);
        if (await alert.TextContentAsync() is { Length: > 0 } refusal)
            throw await alert.GetAttributeAsync("data-code") == "amount-not-positive"
                ? new AmountNotPositive()
                : new InvalidOperationException(refusal);
        var quotes = page.Locator("#quotes tr");
        var shown = await quotes.EvaluateAllAsync<QuoteShown[]>(
            "rows => rows.map(row => ({ productId: row.dataset.product, amount: Number(row.querySelector('.amount').textContent), price: Number(row.querySelector('.price').textContent), currency: row.querySelector('.currency').textContent }))");
        return new CartPriced(default, cart.ClientId, cart.Currency,
            [
                .. shown.Select(quote => new QuoteDto(
                    new ProductId(Guid.Parse(quote.ProductId)),
                    quote.Amount,
                    new Money(quote.Price, Enum.Parse<Currency>(quote.Currency))))
            ]);
    }

    public async ValueTask DisposeAsync()
    {
        if (_browser is not null) await _browser.DisposeAsync();
        _playwright?.Dispose();
        await _app.DisposeAsync();
    }
}
