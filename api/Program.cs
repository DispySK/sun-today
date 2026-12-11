using Polly;
using System.Text.Json;
using System.Text.Json.Serialization;
using SunToday.Api;

var builder = WebApplication.CreateBuilder(args);
var tiles = Path.GetFullPath(builder.Configuration["TilesFolder"] ?? "../tiles", builder.Environment.ContentRootPath);
var ground = Path.GetFullPath(builder.Configuration["GroundFolder"] ?? "../ground", builder.Environment.ContentRootPath);

builder.Services.AddMemoryCache();
builder.Services.AddResponseCompression(o => o.EnableForHttps = true);
builder.Services.AddHttpClient<AddressClient>().AddStandardResilienceHandler();
builder.Services.AddHttpClient<ForecastClient>().AddStandardResilienceHandler();
builder.Services.AddSingleton(new TileStore(tiles));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddTransient<SunService>();
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));

var app = builder.Build();

app.UseResponseCompression();

app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (Exception error) when ((error is HttpRequestException or TaskCanceledException or ExecutionRejectedException) && !context.Response.HasStarted)
    {
        app.Logger.LogWarning(error, "Address search or forecast is not answering");
        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
    }
});

app.MapGet("/api/addresses", async (string q, AddressClient addresses) =>
    q.Trim().Length is < 3 or > 100 ? Results.Ok(Array.Empty<Address>()) : Results.Ok(await addresses.SearchAsync(q.Trim())));

app.MapGet("/api/addresses/nearest", async (double x, double y, AddressClient addresses) =>
    await addresses.NearestAsync(x, y) is { } address ? Results.Ok(address) : Results.NotFound());

app.MapGet("/api/sky", async (SunService sun) => await sun.SkyAsync());

app.MapGet("/api/sun", async (string address, SunService sun, int floor = 0) =>
    await sun.AnswerAsync(address, floor) is { } answer ? Results.Ok(answer) : Results.NotFound());

MapFiles("tiles", tiles);
MapFiles("ground", ground);

app.Run();

void MapFiles(string name, string folder) =>
    app.MapGet($"/api/{name}/{{column:int}}/{{row:int}}", (int column, int row, HttpResponse response) =>
    {
        var file = Path.Combine(folder, $"{column}_{row}.json.gz");
        if (!File.Exists(file)) return Results.Ok(Array.Empty<object>());
        response.Headers.ContentEncoding = "gzip";
        response.Headers.CacheControl = "public, max-age=86400";
        return Results.File(file, "application/json");
    });
