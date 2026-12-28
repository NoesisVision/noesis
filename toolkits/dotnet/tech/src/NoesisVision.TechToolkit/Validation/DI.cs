using System.Reflection;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Validation;

[TechnicalService]
public static class DI
{
    extension(IServiceCollection services)
    {
        /// <summary>
        /// Registers every <see cref="IValidator{T}"/> found in the assemblies, also one nested in its input, as a
        /// singleton: a validator holds no state and reads nothing but the input. An input can have several.
        /// </summary>
        public IServiceCollection AddValidators(params Assembly[] modules)
        {
            foreach (var validator in modules.SelectMany(module => module.GetTypes()).Where(IsConcreteClass))
            foreach (var service in validator.GetInterfaces().Where(IsValidator))
                services.TryAddEnumerable(ServiceDescriptor.Singleton(service, validator));

            return services;
        }
    }

    private static bool IsConcreteClass(Type type) =>
        type is { IsClass: true, IsAbstract: false, IsGenericTypeDefinition: false };

    private static bool IsValidator(Type service) =>
        service.IsGenericType && service.GetGenericTypeDefinition() == typeof(IValidator<>);
}
