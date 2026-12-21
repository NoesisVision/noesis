using System.Reflection;
using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.TechToolkit.Application;

public static partial class DI
{
    extension(IServiceCollection services)
    {
        /// <summary>
        /// Registers all query handlers found in the assemblies, except open generic ones, such as decorators. Fails when
        /// two classes implement the same handler interface.
        /// </summary>
        public IServiceCollection AddQueryHandlers(params Assembly[] modules) =>
            AddOnlyHandlers(services, modules, service => IsClosing(service, typeof(QueryHandler<,>)));

        /// <summary>
        /// Wraps all query handlers registered so far. The first decorator runs first. Each one must be an open generic
        /// query handler. It skips queries that its type constraints exclude.
        /// </summary>
        public IServiceCollection DecorateQueryHandlersOutermostFirst(params Type[] outermostFirst) =>
            DecorateHandlers(services, outermostFirst, "query handlers", typeof(QueryHandler<,>));
    }
}
