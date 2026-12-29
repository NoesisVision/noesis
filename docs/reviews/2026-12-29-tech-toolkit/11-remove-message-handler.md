# 11. Remove `MessageHandler` and `Message`

**Decision:** rejected. `MessageHandler`, `Message`, `CommandHandler` and `QueryHandler` stay.

**Component:** events. **Kind:** removal. **Breaking:** yes, for code that dispatches events as `MessageHandler`.

## What is wrong today

`EventHandler<TEvent>` inherits `MessageHandler`, "for a message whose type is known only at run time", and implements it with a
type check. Nothing in the toolkit, the BDD toolkit or the example application calls it. A handler of two events pays for it: the
compiler cannot choose between the two default implementations, so the class must write a third one.

```csharp
internal sealed class OrderPlacedHandler : EventHandler<OnlineOrderPlaced>, EventHandler<WholesaleOrderPlaced>
{
    [ExcludeFromScan]
    public Task Handle(Message message) => message switch
    {
        OnlineOrderPlaced onlineOrderPlaced => Handle(onlineOrderPlaced),
        WholesaleOrderPlaced wholesaleOrderPlaced => Handle(wholesaleOrderPlaced),
        _ => throw new ArgumentOutOfRangeException(nameof(message), message, null)
    };
```

This switch compiles without the third event that somebody adds later.

## Proposal

```csharp
public interface Event;

public interface Command;

public interface EventHandler<in TEvent>
    where TEvent : Event
{
    Task Handle(TEvent @event);
}
```

The handler of the example loses the switch and keeps its two behaviors.

If an application needs a dispatcher by the run-time type one day, for example for an outbox, the dispatcher can hold one generic
method. No handler has to know about it:

```csharp
private static async Task Dispatch<TEvent>(IServiceProvider scope, TEvent @event) where TEvent : Event
{
    foreach (var handler in scope.GetServices<EventHandler<TEvent>>())
        await handler.Handle(@event);
}
```

I did not build this one, because nothing needs it yet.

## Verified

The core suite passes without the three tests that checked `MessageHandler` itself. The example application compiles and its specs
pass.

## Your decision: command and query handlers

`CommandHandler`, `QueryHandler` and their registration, decorators and verification have no caller outside of tests either. The
README says that they are for an application that already has such classes, so I left them. If no such application is
planned, removing them saves a second name for each concept of the package.
