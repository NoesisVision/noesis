using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>Turns data that was read, from the database or from another system, into objects of the application.</summary>
[TechnicalService]
public static class ReadData
{
    /// <summary>
    /// Returns what <paramref name="convert"/> returns. When the data breaks a rule, that is when it throws a
    /// <see cref="DomainError"/>, an <see cref="ImpossibleStateError"/> or a <see cref="CorruptedDataError"/> without a
    /// resource, throws a <see cref="CorruptedDataError"/> that names the resource. Any other exception passes.
    /// </summary>
    /// <param name="resource">The kind of the resource, e.g. <c>Order</c>.</param>
    /// <param name="id">The id of the resource.</param>
    /// <param name="convert">Converts data that is already read. It must not return a task.</param>
    public static T Of<T>(string resource, object id, Func<T> convert)
    {
        try
        {
            return convert();
        }
        catch (Exception cause) when (cause is DomainError or ImpossibleStateError or CorruptedDataError { Resource: null })
        {
            throw new CorruptedDataError(resource, id, cause);
        }
    }
}
