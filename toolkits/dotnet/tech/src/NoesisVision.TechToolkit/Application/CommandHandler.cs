using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

[TechnicalService]
public interface CommandHandler<in TCommand>
    where TCommand : Command
{
    Task Handle(TCommand command);
}

[TechnicalService]
public interface CommandHandler<in TCommand, TResult>
    where TCommand : Command
{
    Task<TResult> Handle(TCommand command);
}
