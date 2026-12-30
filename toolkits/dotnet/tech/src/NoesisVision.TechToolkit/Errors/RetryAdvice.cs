using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Errors;

/// <summary>Tells whether it is worth repeating work that failed, for any exception.</summary>
[TechnicalService]
public sealed class RetryAdvice(IEnumerable<RetryRule> rules)
{
    private readonly RetryRule[] _lastRuleFirst = [.. rules.Reverse(), OfTheToolkit];

    /// <summary>
    /// The answer of the rule that was added last and knows the exception. The toolkit's own errors have a rule already,
    /// which any added one can overrule.
    /// </summary>
    public Retry For(Exception exception) => _lastRuleFirst
        .Select(rule => rule(exception))
        .FirstOrDefault(retry => retry != Retry.Unknown);

    private static Retry OfTheToolkit(Exception exception) => exception switch
    {
        TemporaryError => Retry.Later,
        TimeoutException or OperationCanceledException { InnerException: TimeoutException } => Retry.OnlyIfIdempotent,
        DomainError or NotFoundException or InputValidationException => Retry.Never,
        CorruptedDataError or ImpossibleStateError or DesignError => Retry.Never,
        _ => Retry.Unknown
    };
}
