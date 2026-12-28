using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace MyCompany.ECommerce.Sales.UiSpike;

/// <summary>
/// A page of the online shop the application lacks: it prices a cart through the API and shows the
/// quotes. It shows what a client sees, and returns nothing a driver could read as an output.
/// </summary>
internal sealed class CartPage : IStartupFilter
{
    public const string Path = "/spike/cart";

    private const string Html = """
        <!doctype html>
        <html lang="en">
        <head><meta charset="utf-8"><title>Cart</title></head>
        <body>
        <form id="cart">
          <label>Client <input name="clientId"></label>
          <label>Currency <input name="currency"></label>
          <label>Product <input name="productId"></label>
          <label>Amount <input name="amount" type="number"></label>
          <button type="submit">Price the cart</button>
        </form>
        <table id="quotes"><tbody></tbody></table>
        <p id="refusal" role="alert"></p>
        <script>
        document.getElementById('cart').addEventListener('submit', async event => {
          event.preventDefault();
          const form = new FormData(event.target);
          const response = await fetch('/api/online/cart-pricings/v1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              clientId: form.get('clientId'),
              currency: form.get('currency'),
              cartItems: [{ productId: form.get('productId'), amount: Number(form.get('amount')) }],
            }),
          });
          const body = await response.json();
          if (!response.ok) {
            const refusal = document.getElementById('refusal');
            refusal.dataset.code = body.code ?? '';
            refusal.textContent = body.code === 'amount-not-positive' ? 'The amount must be above zero.' : body.title;
            return;
          }
          document.querySelector('#quotes tbody').innerHTML = body.quotes.map(quote =>
            `<tr data-product="${quote.productId}"><td class="amount">${quote.amount}</td>` +
            `<td class="price">${quote.price.value}</td><td class="currency">${quote.price.currency}</td></tr>`).join('');
        });
        </script>
        </body>
        </html>
        """;

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Map(Path, page => page.Run(context =>
        {
            context.Response.ContentType = "text/html";
            return context.Response.WriteAsync(Html);
        }));
        next(app);
    };
}
