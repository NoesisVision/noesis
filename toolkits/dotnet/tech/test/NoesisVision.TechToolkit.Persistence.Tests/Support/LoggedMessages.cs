using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

internal sealed class LoggedMessages : ConcurrentQueue<(LogLevel Level, string Message)>, ILoggerProvider, ILogger
{
    public ILogger CreateLogger(string categoryName) => this;

    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

    public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Information;

    public void Log<TState>(
        LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
        Enqueue((logLevel, formatter(state, exception)));

    public void Dispose() { }
}
