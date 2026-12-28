using MyCompany.ECommerce.Sales;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Errors;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Errors;
using NoesisVision.TechToolkit.Persistence.Transactions;

var builder = WebApplication.CreateBuilder(args);
builder.AddErrorHandling(problemTypePrefix: "urn:mycommerce:problems:");
builder.AddPersistenceErrorHandling();
builder.AddRequestCancellation();
builder.AddStrictJson();
builder.AddApiVersions();
builder.AddNodaTimeJson();
builder.AddOpenApiDocuments("MyCommerce Sales", (name, configure) => builder.Services.AddOpenApi(name, configure));
builder.AddTransactions("SalesDB", dataSource => dataSource.MapNodaTime());
builder.Services.AddSales();

var app = builder.Build();

app.UseErrorHandling();
app.UseRequestCancellation();
app.UseApiVersions();

app.MapGroup("/api")
    .ProducesValidationProblem()
    .ProducesProblem(StatusCodes.Status422UnprocessableEntity)
    .MapWholesaleOrdering()
    .MapOnlineOrdering();

if (app.Environment.IsDevelopment())
    app.MapOpenApi(OpenApiDocuments.Route);

await app.VerifyUseCases();
await app.RunAsync();
