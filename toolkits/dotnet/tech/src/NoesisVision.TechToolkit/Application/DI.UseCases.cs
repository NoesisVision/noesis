using System.Reflection;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

[TechnicalService]
public static partial class DI
{
    /// <summary>
    /// Registers a use case for every public static method of the service that returns
    /// <see cref="UseCase{TInput,TOutput}"/>. The container provides the method's parameters. Each input type can have
    /// only one use case.
    /// </summary>
    public static IServiceCollection AddBehaviorsOf(this IServiceCollection services, Type applicationService) =>
        Decorators.Register(services, () =>
        {
            foreach (var factory in applicationService.GetMethods(BindingFlags.Public | BindingFlags.Static)
                .Where(method => IsUseCase(method.ReturnType)))
                AddBehavior(services, factory);
        });

    /// <summary>
    /// Wraps every use case, also one that <see cref="AddBehaviorsOf"/> registers later. The first decorator runs first,
    /// and those of a later call run inside those of an earlier one. A decorator added twice runs once. Each one must be
    /// an open generic <see cref="UseCaseDecorator{TInput,TOutput}"/>, e.g. <c>typeof(TransactionalUseCase&lt;,&gt;)</c>.
    /// </summary>
    public static IServiceCollection DecorateUseCasesOutermostFirst(
        this IServiceCollection services, params Type[] outermostFirst) =>
        Decorators.Add(services, outermostFirst.Select(decorator => (typeof(UseCase<,>), Checked(decorator))).ToList());

    /// <summary>
    /// Fails when a use case that <see cref="AddBehaviorsOf"/> registered cannot be created, and names each one with the
    /// dependency it misses. Fails also when an endpoint asks for a use case that nobody registered, so call it after the
    /// endpoints are mapped. <c>ValidateOnBuild</c> does not see the parameters of a behavior. Creates every use case
    /// with its dependencies and decorators, but runs none.
    /// </summary>
    public static Task VerifyUseCases(this WebApplication app)
    {
        var registered = app.Services.GetServices<RegisteredUseCase>().Select(each => each.UseCase).ToList();

        return Verify(app.Services, "Use cases", registered, EndpointUseCases.FailuresOf(app, registered));
    }

    private static void AddBehavior(IServiceCollection services, MethodInfo factory)
    {
        var behavior = $"{factory.DeclaringType!.Name}.{factory.Name}";
        if (factory.IsGenericMethodDefinition)
            throw new InvalidOperationException(
                $"{behavior}: a behavior is no generic method; the container cannot name its use case.");

        var useCase = factory.ReturnType;
        var input = useCase.GenericTypeArguments[0];
        if (services.Any(service => IsUseCase(service.ServiceType) && service.ServiceType.GenericTypeArguments[0] == input))
            throw new InvalidOperationException(
                $"{behavior}: another behavior already takes {input.FullName}; one input type belongs to one behavior.");

        var dependencies = factory.GetParameters().Select(parameter => parameter.ParameterType).ToArray();
        services.AddScoped(useCase, provider =>
            factory.Invoke(null, BindingFlags.DoNotWrapExceptions, null,
                [.. dependencies.Select(provider.GetRequiredService)], null)!);
        services.AddSingleton(new RegisteredUseCase(useCase));
    }

    private static Type Checked(Type decorator) =>
        decorator.IsGenericTypeDefinition && decorator.GetGenericArguments().Length == 2 &&
        decorator.GetInterfaces().Any(implemented =>
            implemented.IsGenericType && implemented.GetGenericTypeDefinition() == typeof(UseCaseDecorator<,>))
            ? decorator
            : throw new InvalidOperationException(
                $"{decorator} cannot decorate use cases: it must be an open generic class of TInput and TOutput " +
                $"implementing {typeof(UseCaseDecorator<,>).Name}.");

    internal static bool IsUseCase(Type type) =>
        type is { IsGenericType: true } && type.GetGenericTypeDefinition() == typeof(UseCase<,>);
}
