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
                return new HttpValidationProblemDetails(refused.Errors.ToDictionary()) { Status = StatusCodes.Status400BadRequest };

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

**A name is converted once.** Only the names in a body that cannot be read are already those of the client. All others come from C# members: from
validators, from `TypedResults.ValidationProblem`, from the framework's `AddValidation` and from an `IExceptionHandler` of the application.

```csharp
/// <summary>The path of a C# member under the naming policy of the JSON options: <c>Lines[1].UnitPrice</c> gives <c>lines[1].unitPrice</c>.</summary>
public static string InJson(string member, HttpContext http)
```

**The name of a parameter comes from its attribute**, `X-Page` for `[FromHeader(Name = "X-Page")]`, which the metadata of the endpoint has.
A parameter without such a name is named as in JSON, as before:

```csharp
}).FirstOrDefault(name => name is not null) ?? MemberNames.InJson(parameter, http);
```

My prototype left the policy out here. A member `PageSize` of an `[AsParameters]` object was then `PageSize` when it could not be read and
`pageSize` when a validator refused it.

**The toolkit's part of `CustomizeProblemDetails` runs after the application's**, whichever was registered first, and converts the names:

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

    // An input that cannot be read already has the names that the client sent. All others come from C# members.
    if (context.Exception is not BadHttpRequestException)
        validation.Errors = validation.Errors
            .GroupBy(error => MemberNames.InJson(error.Key, context.HttpContext), error => error.Value)
            .ToDictionary(member => member.Key, codes => codes.SelectMany(each => each).Distinct().ToArray());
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
- A parameter with a name in its attribute has that name in `errors`: `X-Page`, not `page`.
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
