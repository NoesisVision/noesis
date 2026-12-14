using System.Reflection;
using MyCompany.ECommerce.TechnicalStuff;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Monolith.Startup;

internal static class BehaviorRegistration
{
    /// <summary>
    /// Registers each behavior of an application service on its own: every public static method of
    /// the service that returns a <see cref="UseCase{TInput,TOutput}"/>. The parameters of the
    /// method are the dependencies of the behavior, so resolving the behavior, as an endpoint does,
    /// creates its own dependencies and no others.
    /// </summary>
    public static IServiceCollection AddBehaviorsOf(this IServiceCollection services, Type applicationService)
    {
        foreach (var factory in applicationService.GetMethods(BindingFlags.Public | BindingFlags.Static)
                     .Where(method => method.ReturnType is { IsGenericType: true } type &&
                                      type.GetGenericTypeDefinition() == typeof(UseCase<,>)))
        {
            var useCase = factory.ReturnType;
            var input = useCase.GenericTypeArguments[0];
            if (services.Any(service => service.ServiceType is { IsGenericType: true } type &&
                                        type.GetGenericTypeDefinition() == typeof(UseCase<,>) &&
                                        type.GenericTypeArguments[0] == input))
                throw new DesignError(
                    $"{applicationService.Name}.{factory.Name}: another behavior already takes {input.FullName}; " +
                    "one input type belongs to one behavior");
            var dependencies = factory.GetParameters().Select(parameter => parameter.ParameterType).ToArray();
            services.AddScoped(useCase, provider =>
                factory.Invoke(null, [.. dependencies.Select(provider.GetRequiredService)])!);
        }

        return services;
    }
}
