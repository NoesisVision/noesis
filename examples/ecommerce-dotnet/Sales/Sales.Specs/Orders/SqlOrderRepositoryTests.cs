using Microsoft.Extensions.DependencyInjection;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Specs.Support;
using NoesisVision.TechToolkit.Persistence;
using NoesisVision.TechToolkit.Persistence.Transactions;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

public sealed class SqlOrderRepositoryTests(SalesAtApiLevel sales) : IClassFixture<SalesAtApiLevel>
{
    [Fact]
    public async Task AnOrderIsLoadedAsItWasSavedWithItemsChangedOrNot()
    {
        var id = await AddOrder();

        await ChangeOrder(id, order => order.Add(TenBoxesOfPaper));
        await ChangeOrder(id, order => Task.FromResult(
            order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)));
        await ChangeOrder(id, order => order.Place(Today));
    }

    [Fact]
    public async Task AnOrderPlacedAtOnceIsLoadedWithItsFinalPrices()
    {
        var order = new Order.Factory(new SampleRiskLimits()).ImmediatelyPlacedBasedOn(StandardOffer, Today);

        await InUnitOfWork(async orders =>
        {
            await orders.Save(order);
            await orders.Save(OrderHeader.New(order.Id, AClient, SalesChannel.Wholesale, Invoicing));
            return order.Id;
        });

        Assert.Equal(PrivateState.Of(order), PrivateState.Of(await LoadOrder(order.Id)));
    }

    [Fact]
    public async Task AHeaderIsLoadedAsItWasSavedWithNotesChangedOrNot()
    {
        var id = await AddOrder();

        await ChangeHeader(id, header => header.InvoicingDetails = Invoicing);
        await ChangeHeader(id, header => header.AddNote(Guid.NewGuid(), "Call first", Today));
        await ChangeHeader(id, header => header.EditNote(header.Notes[0].Id, "Call later", Tomorrow));
        await ChangeHeader(id, header => header.RemoveNote(header.Notes[0].Id));
    }

    [Fact]
    public async Task AStaleOrderIsNotPlaced()
    {
        var id = await AddOrder();
        await ChangeOrder(id, order => order.Add(TenBoxesOfPaper));
        await ChangeOrder(id, order => Task.FromResult(
            order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)));

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => InUnitOfWork(async orders =>
        {
            var (stale, _) = await orders.GetWithClientBy(id, SalesChannel.Wholesale);
            await ChangeOrder(id, order => order.Add(TenBoxesOfPaper));
            await stale.Place(Today);
            await orders.Save(stale);
            return stale;
        }));

        Assert.Null((await LoadOrder(id)).PlacedOn);
    }

    [Fact]
    public async Task AStaleHeaderIsNotSaved()
    {
        var id = await AddOrder();

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => InUnitOfWork(async orders =>
        {
            var stale = await orders.GetHeaderBy(id, SalesChannel.Wholesale);
            await ChangeHeader(id, header => header.AddNote(Guid.NewGuid(), "Call first", Today));
            stale.InvoicingDetails = Invoicing;
            await orders.Save(stale);
            return stale;
        }));

        Assert.Null((await LoadHeader(id)).InvoicingDetails);
    }

    [Fact]
    public async Task AnOrderIsFoundWithItsClientInItsOwnSalesChannelOnly()
    {
        var id = await AddOrder();

        var (_, clientId) = await InUnitOfWork(orders => orders.GetWithClientBy(id, SalesChannel.Wholesale));

        Assert.Equal(AClient, clientId);
        await Assert.ThrowsAsync<NotFoundException>(() =>
            InUnitOfWork(orders => orders.GetWithClientBy(id, SalesChannel.OnlineSale)));
        await Assert.ThrowsAsync<NotFoundException>(() =>
            InUnitOfWork(orders => orders.GetWithClientBy(OrderId.New(), SalesChannel.Wholesale)));
    }

    private Task<OrderId> AddOrder() => InUnitOfWork(async orders =>
    {
        var order = EmptyOrder();
        await orders.Save(order);
        await orders.Save(OrderHeader.New(order.Id, AClient, SalesChannel.Wholesale, invoicingDetails: null));
        return order.Id;
    });

    private async Task ChangeOrder(OrderId id, Func<Order, Task> change)
    {
        var saved = await InUnitOfWork(async orders =>
        {
            var (order, _) = await orders.GetWithClientBy(id, SalesChannel.Wholesale);
            await change(order);
            await orders.Save(order);
            return PrivateState.Of(order);
        });
        Assert.Equal(saved, PrivateState.Of(await LoadOrder(id)));
    }

    private async Task ChangeHeader(OrderId id, Action<OrderHeader> change)
    {
        var saved = await InUnitOfWork(async orders =>
        {
            var header = await orders.GetHeaderBy(id, SalesChannel.Wholesale);
            change(header);
            await orders.Save(header);
            return PrivateState.Of(header);
        });
        Assert.Equal(saved, PrivateState.Of(await LoadHeader(id)));
    }

    private Task<Order> LoadOrder(OrderId id) =>
        InUnitOfWork(async orders => (await orders.GetWithClientBy(id, SalesChannel.Wholesale)).Order);

    private Task<OrderHeader> LoadHeader(OrderId id) =>
        InUnitOfWork(orders => orders.GetHeaderBy(id, SalesChannel.Wholesale));

    private async Task<TResult> InUnitOfWork<TResult>(Func<Order.Repository, Task<TResult>> work)
    {
        await using var scope = sales.Services.CreateAsyncScope();
        var orders = scope.ServiceProvider.GetRequiredService<Order.Repository>();
        return await scope.ServiceProvider.GetRequiredService<UnitOfWork>().Execute(() => work(orders));
    }
}
