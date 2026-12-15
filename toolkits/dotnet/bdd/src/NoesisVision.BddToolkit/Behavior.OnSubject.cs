using NoesisVision.Annotations.Logical;
using System.Reflection;

namespace NoesisVision.BddToolkit;

/// <summary>A behavior that runs on an instance of <typeparamref name="TSubject"/>.</summary>
[ValueObject("Behavior on subject")]
public sealed class Behavior<TSubject, TInput, TOutput>(
    string name, MethodInfo method, Func<TSubject, TInput, Task<TOutput>> invoke)
    : Behavior<TInput, TOutput>(name, method, typeof(TSubject))
{
    public Task<TOutput> InvokeOn(TSubject subject, TInput input) => invoke(subject, input);

    public override Task<TOutput> InvokeOn(object subject, TInput input) => invoke((TSubject)subject, input);
}
