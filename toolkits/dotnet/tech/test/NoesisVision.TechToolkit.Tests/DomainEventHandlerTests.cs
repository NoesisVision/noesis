using NoesisVision.TechToolkit.Messages;

namespace NoesisVision.TechToolkit.Tests;

public sealed class DomainEventHandlerTests
{
    [Fact]
    public async Task AMessageOfTheEventTypeIsHandledAsThatEvent()
    {
        var shipping = new Shipping();
        MessageHandler handler = shipping;

        await handler.Handle(new OrderShipped("paper"));

        Assert.Equal([new OrderShipped("paper")], shipping.Handled);
    }

    [Fact]
    public async Task AMessageOfAnotherTypeIsADesignError()
    {
        MessageHandler handler = new Shipping();

        var error = await Assert.ThrowsAsync<DesignError>(() => handler.Handle(new OrderReturned("paper")));

        Assert.Equal("OrderReturned in incompatible with Shipping", error.Message);
    }
}
