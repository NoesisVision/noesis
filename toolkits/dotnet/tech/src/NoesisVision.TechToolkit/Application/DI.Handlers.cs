using System.Reflection;
using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.TechToolkit.Application;

public static partial class DI
{
    private static IServiceCollection AddOnlyHandlers(IServiceCollection services, Assembly[] modules, Func<Type, bool> isHandler) =>
        Decorators.Register(services, () =>
        {
            foreach (var handler in ClosedClassesOf(modules))
            foreach (var service in handler.GetInterfaces().Where(isHandler))
            {
                if (services.FirstOrDefault(existing => existing is { IsKeyedService: false } && existing.ServiceType == service) is { } existing)
                {
                    throw new InvalidOperationException(
                        $"Convention conflict: {service} is implemented by both " +
                        $"{existing.ImplementationType?.ToString() ?? "an explicit registration"} and {handler}. " +
                        "Exactly one implementation is allowed.");
                }

                services.AddScoped(service, handler);
            }
        });

    private static IServiceCollection DecorateHandlers(
        IServiceCollection services, Type[] outermostFirst, string kind, params Type[] handlers) =>
        Decorators.Add(services, outermostFirst.Select(decorator => (HandlerDecoratedBy(decorator, kind, handlers), decorator)).ToList());

    private static Type HandlerDecoratedBy(Type decorator, string kind, Type[] handlers) =>
        decorator.IsGenericTypeDefinition &&
        handlers.FirstOrDefault(handler => decorator.GetInterfaces().Any(implemented =>
            IsClosing(implemented, handler) &&
            implemented.GenericTypeArguments.SequenceEqual(decorator.GetGenericArguments()))) is { } decorated
            ? decorated
            : throw new InvalidOperationException(
                $"{decorator} cannot decorate {kind}: it must be an open generic class implementing " +
                $"{string.Join(" or ", handlers.Select(handler => handler.Name))} with its own type parameters, in their order.");

    private static IEnumerable<Type> ClosedClassesOf(Assembly[] modules) => modules
        .SelectMany(module => module.GetTypes())
        .Where(type => type is { IsClass: true, IsAbstract: false } && IsClosed(type));

    private static bool IsClosing(Type service, Type openGeneric) =>
        service.IsGenericType && service.GetGenericTypeDefinition() == openGeneric;

    private static bool IsClosed(Type type) => !type.IsGenericTypeDefinition;
}
