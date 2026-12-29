using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Tests;

public sealed class EndpointResultsTests
{
    [Fact]
    public async Task A_command_without_a_result_is_answered_with_204()
    {
        await using var app = await Started();

        var response = await app.GetTestClient().PostAsync("/parcels/7/shipping", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal([7], app.Services.GetRequiredService<ShippedParcels>());
    }

    [Theory]
    [InlineData("/parcels/by-handler")]
    [InlineData("/parcels/by-use-case")]
    public async Task A_result_is_answered_with_201_and_the_location_of_what_was_created(string path)
    {
        await using var app = await Started();

        var response = await app.GetTestClient().PostAsync(path, null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal("/parcels/7", response.Headers.Location?.OriginalString);
        Assert.Equal(new Packed(7), await response.Content.ReadFromJsonAsync<Packed>(TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task A_value_object_is_its_value_in_the_location()
    {
        await using var app = await Started();

        var response = await app.GetTestClient().PostAsync("/parcels/with-value-object", null, TestContext.Current.CancellationToken);

        Assert.Equal("/parcels/7", response.Headers.Location?.OriginalString);
    }

    [Fact]
    public async Task A_route_that_does_not_exist_is_a_design_error_that_names_it()
    {
        await using var app = await Started();

        var error = await Assert.ThrowsAsync<DesignError>(() =>
            app.GetTestClient().PostAsync("/parcels/without-route", null, TestContext.Current.CancellationToken));

        Assert.Equal("No route has the name 'GetParcels' and takes the values [id, 7].", error.Message);
    }

    private static async Task<WebApplication> Started()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseTestServer();
        builder.Services
            .AddSingleton<ShippedParcels>()
            .AddScoped<CommandHandler<ShipParcel>, ShipParcelHandler>()
            .AddScoped<CommandHandler<PackParcel, Packed>, PackParcelHandler>()
            .AddScoped<UseCase<PackParcel, Packed>>(_ => _ => Task.FromResult(new Packed(7)));

        var app = builder.Build();
        app.MapGet("/parcels/{id:int}", (int id) => new Packed(id)).WithName("GetParcel");
        app.MapPost("/parcels/{id:int}/shipping", (int id, CommandHandler<ShipParcel> handler) =>
            handler.NoContent(new ShipParcel(id)));
        app.MapPost("/parcels/by-handler", (CommandHandler<PackParcel, Packed> handler) =>
            handler.CreatedAtRoute(new PackParcel(), "GetParcel", packed => new { id = packed.Id }));
        app.MapPost("/parcels/by-use-case", (UseCase<PackParcel, Packed> pack) =>
            pack.CreatedAtRoute(new PackParcel(), "GetParcel", packed => new { id = packed.Id }));
        app.MapPost("/parcels/with-value-object", (UseCase<PackParcel, Packed> pack) =>
            pack.CreatedAtRoute(new PackParcel(), "GetParcel", packed => new { id = new ParcelId(packed.Id) }));
        app.MapPost("/parcels/without-route", (UseCase<PackParcel, Packed> pack) =>
            pack.CreatedAtRoute(new PackParcel(), "GetParcels", packed => new { id = packed.Id }));
        await app.StartAsync(TestContext.Current.CancellationToken);

        return app;
    }

    private sealed record ShipParcel(int Id) : Command;

    private sealed record PackParcel : Command;

    private sealed record Packed(int Id);

    private readonly record struct ParcelId(int Value) : ValueObject<int>;

    private sealed class ShippedParcels : List<int>;

    private sealed class ShipParcelHandler(ShippedParcels shipped) : CommandHandler<ShipParcel>
    {
        public Task Handle(ShipParcel command)
        {
            shipped.Add(command.Id);
            return Task.CompletedTask;
        }
    }

    private sealed class PackParcelHandler : CommandHandler<PackParcel, Packed>
    {
        public Task<Packed> Handle(PackParcel command) => Task.FromResult(new Packed(7));
    }
}
