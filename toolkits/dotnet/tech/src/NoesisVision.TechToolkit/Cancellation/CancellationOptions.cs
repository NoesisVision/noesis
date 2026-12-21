using System.ComponentModel.DataAnnotations;
using Microsoft.Extensions.Hosting;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Cancellation;

[ValueObject]
public sealed class CancellationOptions
{
    public const string SectionName = "Cancellation";

    /// <summary>Time left for cancelled work to roll back before the host stops waiting.</summary>
    public static readonly TimeSpan ShutdownMargin = TimeSpan.FromSeconds(5);

    /// <summary>
    /// How long running work may continue after the host starts to stop. Then it is cancelled. Default:
    /// <see cref="HostOptions.ShutdownTimeout"/> minus <see cref="ShutdownMargin"/>.
    /// </summary>
    [Range(typeof(TimeSpan), "00:00:00", "01:00:00")]
    public TimeSpan? ShutdownGracePeriod { get; set; }

    internal TimeSpan GracePeriodWithin(TimeSpan shutdownTimeout) =>
        ShutdownGracePeriod ?? (shutdownTimeout > ShutdownMargin ? shutdownTimeout - ShutdownMargin : TimeSpan.Zero);
}
