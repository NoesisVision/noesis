using System.Reflection;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

[TechnicalService]
public static class UseCaseRegistration
{
    /// <summary>
    /// Registers each behavior of an application service on its own: every public static method of
    /// the service that returns a <see cref="UseCase{TInput,TOutput}"/>. The parameters of the
    /// method are the dependencies of the behavior, so resolving the behavior, as an endpoint does,
    /// creates its own dependencies and no others. Two behaviors that take one input type are
    /// refused, since the input type is how the container finds a use case, and so is a generic
    /// method, whose use case has no type the container can name.
    /// </summary>
    public static IServiceCollection AddBehaviorsOf(this IServiceCollection services, Type applicationService)
    {
        foreach (var factory in applicationService.GetMethods(BindingFlags.Public | BindingFlags.Static)
                     .Where(method => IsUseCase(method.ReturnType)))
        {
            if (factory.IsGenericMethodDefinition)
                throw new InvalidOperationException(
                    $"{applicationService.Name}.{factory.Name}: a behavior is no generic method; the container cannot name its use case.");
            var useCase = factory.ReturnType;
            var input = useCase.GenericTypeArguments[0];
            if (services.Any(service => IsUseCase(service.ServiceType) && service.ServiceType.GenericTypeArguments[0] == input))
                throw new InvalidOperationException(
                    $"{applicationService.Name}.{factory.Name}: another behavior already takes {input.FullName}; " +
                    "one input type belongs to one behavior.");
            var dependencies = factory.GetParameters().Select(parameter => parameter.ParameterType).ToArray();
            services.AddScoped(useCase, provider =>
                factory.Invoke(null, BindingFlags.DoNotWrapExceptions, null,
                    [.. dependencies.Select(provider.GetRequiredService)], null)!);
        }

        return services;
    }

    private static bool IsUseCase(Type type) =>
        type is { IsGenericType: true } && type.GetGenericTypeDefinition() == typeof(UseCase<,>);
}
