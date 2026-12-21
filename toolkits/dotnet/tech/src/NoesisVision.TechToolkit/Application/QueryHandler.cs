using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

[TechnicalService]
public interface QueryHandler<in TQuery, TResult>
    where TQuery : Query
{
    Task<TResult> Handle(TQuery query);
}
