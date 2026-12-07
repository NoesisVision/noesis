namespace MyCompany.ECommerce.TechnicalStuff.Application;

public interface QueryHandler<in TQuery, TResult>
    where TQuery : Query
{
     Task<TResult> Handle(TQuery query);
}