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
            services.AddSingleton(new RegisteredUseCase(useCase));
        }

        return services;
    }

    /// <summary>
    /// Wraps all use cases registered so far. The first decorator runs first. Each one must be an open generic
    /// <see cref="UseCaseDecorator{TInput,TOutput}"/>, e.g. <c>typeof(TransactionalUseCase&lt;,&gt;)</c>.
    /// </summary>
    public static IServiceCollection DecorateUseCasesOutermostFirst(
        this IServiceCollection services, params Type[] outermostFirst)
    {
        foreach (var decorator in outermostFirst.Reverse())
        {
            var checkedDecorator = Checked(decorator);
            for (var index = 0; index < services.Count; index++)
            {
                if (services[index] is { IsKeyedService: false } useCase && IsUseCase(useCase.ServiceType))
                    services[index] = (ServiceDescriptor)DecoratedMethod
                        .MakeGenericMethod(useCase.ServiceType.GenericTypeArguments)
                        .Invoke(null, [useCase, checkedDecorator])!;
            }
        }

        return services;
    }

    /// <summary>
    /// Fails when a use case that <see cref="AddBehaviorsOf"/> registered cannot be created, and names each one with the
    /// dependency it misses. <c>ValidateOnBuild</c> does not see the parameters of a behavior. Creates every use case
    /// with its dependencies and decorators, but runs none.
    /// </summary>
    public static Task VerifyUseCases(this WebApplication app) =>
        Verify(app.Services, "Use cases", app.Services.GetServices<RegisteredUseCase>().Select(registered => registered.UseCase));

    private static readonly MethodInfo DecoratedMethod =
        typeof(DI).GetMethod(nameof(Decorated), BindingFlags.NonPublic | BindingFlags.Static)!;

    private static ServiceDescriptor Decorated<TInput, TOutput>(ServiceDescriptor useCase, Type decorator)
    {
        var create = ActivatorUtilities.CreateFactory(
            decorator.MakeGenericType(typeof(TInput), typeof(TOutput)), [typeof(UseCase<TInput, TOutput>)]);

        return ServiceDescriptor.Describe(useCase.ServiceType, provider =>
        {
            var inner = (UseCase<TInput, TOutput>)(useCase.ImplementationInstance ?? useCase.ImplementationFactory!(provider));
            var decorated = (UseCaseDecorator<TInput, TOutput>)create(provider, [inner]);
            return new UseCase<TInput, TOutput>(decorated.Run);
        }, useCase.Lifetime);
    }

    private static Type Checked(Type decorator) =>
        decorator.IsGenericTypeDefinition && decorator.GetGenericArguments().Length == 2 &&
        decorator.GetInterfaces().Any(implemented =>
            implemented.IsGenericType && implemented.GetGenericTypeDefinition() == typeof(UseCaseDecorator<,>))
            ? decorator
            : throw new InvalidOperationException(
                $"{decorator} cannot decorate use cases: it must be an open generic class of TInput and TOutput " +
                $"implementing {typeof(UseCaseDecorator<,>).Name}.");

    private static bool IsUseCase(Type type) =>
        type is { IsGenericType: true } && type.GetGenericTypeDefinition() == typeof(UseCase<,>);
}
