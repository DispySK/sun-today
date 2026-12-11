using Polly;
using System.Text.Json;
using System.Text.Json.Serialization;
using SunToday.Api;

var builder = WebApplication.CreateBuilder(args);
builder.AddProtection();
var tiles = Path.GetFullPath(builder.Configuration["TilesFolder"] ?? "../tiles", builder.Environment.ContentRootPath);
var ground = Path.GetFullPath(builder.Configuration["GroundFolder"] ?? "../ground", builder.Environment.ContentRootPath);

builder.Services.AddMemoryCache();
builder.Services.AddResponseCompression(o => o.EnableForHttps = true);
builder.Services.AddHttpClient<AddressClient>().AddStandardResilienceHandler();
builder.Services.AddHttpClient<ForecastClient>().AddStandardResilienceHandler(o =>
{
    o.Retry.MaxRetryAttempts = 1;
    o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(4);
    o.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(8);
});
builder.Services.AddSingleton(new TileStore(tiles));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddTransient<SunService>();
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));

var app = builder.Build();

app.UseProtection();
app.UseResponseCompression();
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = file =>
    {
        if (file.Context.Request.Path.StartsWithSegments("/assets"))
            file.Context.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
    }
});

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
    q.Trim().Length is < 3 or > 100 ? Results.Ok(Array.Empty<Address>()) : Results.Ok(await addresses.SearchAsync(q.Trim())))
    .RequireRateLimiting(Protection.Search);

app.MapGet("/api/addresses/nearest", async (double x, double y, AddressClient addresses) =>
    !InDeventer(x, y) ? Results.NotFound() : await addresses.NearestAsync(x, y) is { } address ? Results.Ok(address) : Results.NotFound())
    .RequireRateLimiting(Protection.Nearest);

app.MapGet("/api/sky", async (SunService sun) => await sun.SkyAsync())
    .RequireRateLimiting(Protection.Search);

app.MapGet("/api/sun", async (string address, SunService sun, int floor = 0) =>
    address.Length > 64 ? Results.NotFound() : await sun.AnswerAsync(address, floor) is { } answer ? Results.Ok(answer) : Results.NotFound())
    .RequireRateLimiting(Protection.Sun);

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
    }).RequireRateLimiting(Protection.Files);

static bool InDeventer(double x, double y) => x is >= 200000 and <= 222000 && y is >= 465000 and <= 482000;
