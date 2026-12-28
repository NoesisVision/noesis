using MyCompany.ECommerce.Monolith.Startup;
using MyCompany.ECommerce.Sales;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Errors;
using NoesisVision.TechToolkit.Persistence.Errors;
using NoesisVision.TechToolkit.Persistence.Transactions;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);
builder.AddErrorHandling(problemTypePrefix: "urn:mycommerce:problems:");
builder.AddPersistenceErrorHandling();
builder.AddRequestCancellation();
builder.AddStrictJson();
builder.AddApiVersions();
builder.AddNodaTime();
builder.AddOpenApiDocuments("MyCommerce Sales", (name, configure) => builder.Services.AddOpenApi(name, options =>
{
    configure(options);
    options.AddSchemaTransformer(NodaTimeSupport.DescribeInstant);
}));
builder.AddTransactions("SalesDB", dataSource => dataSource.UseNodaTime());
builder.Services.AddSales();

var app = builder.Build();
await app.VerifyUseCases();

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

await app.RunAsync();
