using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Errors;

[TechnicalService]
public static class DI
{
    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Answers <see cref="ConcurrentChangeException"/> and a unique violation with 409, a transient failure of the
        /// database with 503 and <c>Retry-After</c>, and <see cref="CommitOutcomeUnknownException"/> with 503 without it. The client never sees PostgreSQL's message, which names tables and values. Use it with
        /// <c>AddErrorHandling</c>.
        /// </summary>
        public WebApplicationBuilder AddPersistenceErrorHandling()
        {
            builder.Services.AddExceptionHandler<ConcurrentChangeExceptionHandler>();
            builder.Services.AddExceptionHandler<PostgresExceptionHandler>();

            return builder;
        }
    }
}
