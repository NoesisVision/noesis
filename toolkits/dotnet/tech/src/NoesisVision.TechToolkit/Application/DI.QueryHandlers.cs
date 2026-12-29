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
        /// Wraps every query handler, also one that <c>AddQueryHandlers</c> registers later. The first decorator runs
        /// first, and those of a later call run inside those of an earlier one. A decorator added twice runs once. Each
        /// one must be an open generic query handler. It skips queries that its type constraints exclude.
        /// The application does not start when a query handler is registered without <c>AddQueryHandlers</c>, because that
        /// handler gets no decorators.
        /// </summary>
        public IServiceCollection DecorateQueryHandlersOutermostFirst(params Type[] outermostFirst) =>
            RefuseHandlersRegisteredByHand(
                Decorate(services, outermostFirst, "query handlers", (typeof(QueryHandler<,>), typeof(QueryHandler<,>))));
    }
}
