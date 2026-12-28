using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.UiSpike;

internal sealed class SalesWithCartPage() : SalesApp(Level.Api)
{
    protected override void ConfigureWebHost(IWebHostBuilder web)
    {
        base.ConfigureWebHost(web);
        web.ConfigureServices(services => services.AddTransient<IStartupFilter, CartPage>());
    }
}
