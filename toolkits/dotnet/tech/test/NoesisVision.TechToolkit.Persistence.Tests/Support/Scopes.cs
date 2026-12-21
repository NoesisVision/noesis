using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

public static class Scopes
{
    extension(AsyncServiceScope scope)
    {
        public T Get<T>()
            where T : notnull => scope.ServiceProvider.GetRequiredService<T>();

        public Task<T> InUnitOfWork<T>(Func<Task<T>> work) => scope.Get<UnitOfWork>().Execute(work);

        public Task InUnitOfWork(Func<Task> work) => scope.Get<UnitOfWork>().Execute(work);
    }
}
