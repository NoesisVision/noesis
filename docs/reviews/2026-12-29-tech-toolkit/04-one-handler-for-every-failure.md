# 4. Answer every failure in one handler, and name each member as the client does

**Component:** `Errors` of the core package, the enum check of the Api package.
**Kind:** bug fixes and simplification. **Breaking:** the category of the log entries, see below.

## What is wrong today

Each case was reproduced on a running application.

| Case                                                             | Answer today                                | Expected                    |
| ---------------------------------------------------------------- | ------------------------------------------- | --------------------------- |
| `[JsonPropertyName("SKU_Code")]`, wrong type                     | `skU_Code`                                  | `SKU_Code`                  |
| Dictionary key `Tax.Rate`, wrong type                            | `['Tax.rate']`                              | `['Tax.Rate']`              |
| Two failures, for `Lines` and `lines`                            | **500 with an empty body**                  | 400, codes merged           |
| `GET /number/7 evil" from "y`                                    | `{"evil":["unreadable"]}`                   | `{"id":["unreadable"]}`     |
| `[FromHeader(Name = "X-Page")] int page`                         | `page`                                      | `X-Page`                    |
| The application sets `CustomizeProblemDetails` after the toolkit | no prefix, `instance` or `requestId`        | both apply                  |
| The application sets it before the toolkit                       | dropped without a word                      | both apply                  |
| `TypedResults.ValidationProblem(…, type: "price-list-closed")`   | `validation`                                | `price-list-closed`         |
| The message of a `ConcurrentChangeException`                     | raw line breaks and escape codes in the log | cleaned, as the README says |

The first three have one cause. `CustomizeProblemDetails` applies the JSON naming policy to **every** key of `errors`,
also to the names that System.Text.Json has already given as they are in JSON.

Five classes repeat the same frame of `TryHandleAsync`, for one decision: which exception gives which problem.

## Proposal

**One handler decides.** The Persistence package already has this shape in `PostgresExceptionHandler`.

```csharp
/// <summary>Answers each failure that the toolkit knows, and logs what the client must not see.</summary>
[InAdapter]
internal sealed partial class FailureHandler(
    IProblemDetailsService problems,
    ShutdownCancellation shutdown,
    IOptions<JsonOptions> json,
    ILogger<FailureHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext http, Exception exception, CancellationToken cancellationToken)
    {
        if (AnswerTo(exception, http) is not { } problem)
            return false;

        await problems.WriteProblem(http, exception, problem);
        return true;
    }

    private ProblemDetails? AnswerTo(Exception exception, HttpContext http)
    {
        switch (exception)
        {
            case FixableDomainError error:
                LogRefusal(logger, error.Code, LoggedText.Of(error.Message));
                return Refusal(error, ProblemTypes.BusinessRule, "Business rule violated");

            case UnfixableDomainError error:
                LogUnfixable(logger, error, error.Code, LoggedText.Of(error.Message));
                return Refusal(error, ProblemTypes.UnfixableDomainError, "Request cannot be processed");

            case NotFoundException missing:
                LogMissingResource(logger, LoggedText.Of(missing.Message));
                return Problems.NotFound();

            case InputValidationException refused:
                LogRefusedInput(logger, LoggedText.Of(refused.Message));
                return new HttpValidationProblemDetails(MemberNames.InJson(refused.Errors, json.Value))
                    { Status = StatusCodes.Status400BadRequest };

            case BadHttpRequestException unreadable:
                LogUnreadableRequest(logger, LoggedText.Of(UnreadableInput.ReasonOf(unreadable)));
                return UnreadableInput.ErrorsOf(unreadable, http) is { Count: > 0 } errors
                    ? new HttpValidationProblemDetails(errors) { Status = unreadable.StatusCode }
                    : new ProblemDetails { Status = unreadable.StatusCode };

            case OperationCanceledException when shutdown.Token.IsCancellationRequested && !http.RequestAborted.IsCancellationRequested:
                http.Response.Headers.RetryAfter = "1";
                return Problems.ServiceUnavailable("The service is shutting down. Retry the request.");

            default:
                return null;
        }
    }
```

**A name is converted once, where it comes from.** Validators give C# names, so only those are converted:

```csharp
internal static class MemberNames
{
    /// <summary>The errors of C# members under their names in JSON: <c>Lines[1].UnitPrice</c> gives <c>lines[1].unitPrice</c>.</summary>
    public static Dictionary<string, string[]> InJson(IEnumerable<KeyValuePair<string, string[]>> errors, JsonOptions json)
    {
        var naming = json.SerializerOptions.PropertyNamingPolicy;

        return errors
            .GroupBy(
                error => naming is null ? error.Key : string.Join('.', error.Key.Split('.').Select(naming.ConvertName)),
                error => error.Value)
            .ToDictionary(member => member.Key, codes => codes.SelectMany(each => each).Distinct().ToArray());
    }
}
```

**The name of a parameter comes from the endpoint**, not from the message of the framework. Parameters are not JSON, so the
naming policy does not apply to them:

```csharp
    /// <summary>The name of a parameter as the client writes it: the one in its attribute, e.g. <c>X-Page</c>, or its own.</summary>
    private static string NameSentFor(string parameter, HttpContext http)
    {
        var sources = http.Features.Get<IExceptionHandlerFeature>()?.Endpoint?.Metadata.GetOrderedMetadata<IParameterBindingMetadata>()
            .FirstOrDefault(bound => bound.Name == parameter)?.ParameterInfo.GetCustomAttributes(true) ?? [];
        return sources.Select(source => source switch
        {
            IFromHeaderMetadata header => header.Name,
            IFromQueryMetadata query => query.Name,
            IFromRouteMetadata route => route.Name,
            IFromFormMetadata form => form.Name,
            _ => null
        }).FirstOrDefault(name => name is not null) ?? parameter;
    }
```

**The toolkit's part of `CustomizeProblemDetails` runs after the application's**, whichever was registered first. Problems
that do not come from an exception, such as those of `TypedResults.ValidationProblem` and of the framework's
`AddValidation`, have C# names, so they are converted here:

```csharp
            services.AddProblemDetails();
            services.PostConfigure<ProblemDetailsOptions>(options =>
            {
                var ofTheApplication = options.CustomizeProblemDetails;
                options.CustomizeProblemDetails = context =>
                {
                    ofTheApplication?.Invoke(context);
                    NameTheRequest(context);
                    NameTheKindAndMembersOfARefusedInput(context);
                    PrefixTheKind(context.ProblemDetails, problemTypePrefix);
                    if (exposesExceptions)
                        AddTheException(context);
                };
            });
```

```csharp
    private static void NameTheKindAndMembersOfARefusedInput(ProblemDetailsContext context)
    {
        if (context.ProblemDetails is not HttpValidationProblemDetails validation)
            return;

        if (validation.Type is null || validation.Type.StartsWith(LinkOfTheFramework, StringComparison.Ordinal))
            validation.Type = ProblemTypes.Validation;
        if (context.Exception is null)
            validation.Errors = MemberNames.InJson(
                validation.Errors, context.HttpContext.RequestServices.GetRequiredService<IOptions<JsonOptions>>().Value);
    }
```

**The enum check of the Api package reports like the framework**, so the same code finds the name of the parameter:

```csharp
            foreach (var parameter in enums)
            {
                var text = TextOf(invocation.HttpContext, parameter);
                if (!parameter.Reads(text))
                    throw new BadHttpRequestException(
                        $"Failed to bind parameter \"{parameter.Type.Name} {parameter.Name}\" from \"{text}\".");
            }
```

`LoggedText` becomes public, so that the Persistence package and an `IExceptionHandler` of an application can use it.

## What changes for a caller

- The log category is `FailureHandler` instead of one of five. A log filter on an old category stops matching.
- A member that is sent twice in another case is named as the client wrote it: `DELIVERY`, not `delivery`.
- Several wrong enum parameters are reported one at a time, as the framework does for other types.

## Kept on purpose

- **Regular expressions on framework messages.** ASP.NET gives no structured data about the _kind_ of a binding failure.
  Tests run them on .NET 10 and 11. One greedy part is fixed.
- **A validator's name for a member with `[JsonPropertyName]`.** Only the naming policy is applied. The exact name needs the
  type of the input in the exception and a walk through its JSON metadata. The README states the limit.
- **A `DomainError` inside another exception stays a 500.** Unwrapping it would be a guess.

## A question for the owner: `UnfixableDomainError`

All six uses in the example application are mistakes in the code or wrong stored data. The documentation of the type says
that someone at the application has to look at it. Yet it is answered with 422, so no alert on 5xx answers sees it, and
`DesignError` already means the same with a 500. One `DomainError`, always 422, would remove two classes, one problem type
and one branch. This was not prototyped, because it changes the meaning of a published API.
