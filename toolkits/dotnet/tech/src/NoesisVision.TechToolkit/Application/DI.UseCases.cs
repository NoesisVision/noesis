using System.Reflection;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

[TechnicalService]
public static partial class DI
{
    /// <summary>
    /// Registers a use case for every public static method of the service that returns
    /// <see cref="UseCase{TInput,TOutput}"/>. The container provides the method's parameters. Each input type can have
    /// only one use case. Fails when the service has no such method.
    /// </summary>
    public static IServiceCollection AddBehaviorsOf(this IServiceCollection services, Type applicationService)
    {
        var behaviors = applicationService.GetMethods(BindingFlags.Public | BindingFlags.Static)
            .Where(method => IsUseCase(method.ReturnType))
            .ToList();
        if (behaviors is [])
            throw new InvalidOperationException($"{applicationService} has no public static method that returns a use case.");

        foreach (var behavior in behaviors)
            AddBehavior(services, behavior);

        return services;
    }

    /// <summary>
    /// Wraps every use case, also one that <see cref="AddBehaviorsOf"/> registers later. The first decorator runs first,
    /// and those of a later call run inside those of an earlier one. A decorator added twice runs once. Each one must be
    /// an open generic <see cref="UseCaseDecorator{TInput,TOutput}"/>, e.g. <c>typeof(TransactionalUseCase&lt;,&gt;)</c>.
    /// It skips use cases that its type constraints exclude, and those registered without <see cref="AddBehaviorsOf"/>.
    /// </summary>
    public static IServiceCollection DecorateUseCasesOutermostFirst(
        this IServiceCollection services, params Type[] outermostFirst) =>
        Decorate(services, outermostFirst, "use cases", (typeof(UseCaseDecorator<,>), typeof(UseCase<,>)));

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

        AddUseCaseMethod.MakeGenericMethod(useCase.GenericTypeArguments)
            .Invoke(null, BindingFlags.DoNotWrapExceptions, null, [services, factory], null);
        services.AddSingleton(new RegisteredUseCase(useCase));
    }

    private static readonly MethodInfo AddUseCaseMethod =
        typeof(DI).GetMethod(nameof(AddUseCaseOf), BindingFlags.NonPublic | BindingFlags.Static)!;

    private static void AddUseCaseOf<TInput, TOutput>(IServiceCollection services, MethodInfo factory)
    {
        var create = MethodInvoker.Create(factory);
        var dependencies = factory.GetParameters().Select(DependencyOf).ToArray();

        services.TryAddSingleton<Decorators>();
        services.AddScoped(provider => provider.GetRequiredService<Decorators>().Decorate(
            (UseCase<TInput, TOutput>)create.Invoke(null, [.. dependencies.Select(dependency => dependency(provider))])!,
            provider, decorator => ((UseCaseDecorator<TInput, TOutput>)decorator).Run));
    }

    private static Func<IServiceProvider, object> DependencyOf(ParameterInfo parameter)
    {
        var type = parameter.ParameterType;

        return parameter.GetCustomAttribute<FromKeyedServicesAttribute>() is { Key: var key }
            ? provider => provider.GetRequiredKeyedService(type, key)
            : provider => provider.GetRequiredService(type);
    }

    internal static bool IsUseCase(Type type) =>
        type is { IsGenericType: true } && type.GetGenericTypeDefinition() == typeof(UseCase<,>);
}
