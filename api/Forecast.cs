using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace SunToday.Api;

public class Forecast(IReadOnlyDictionary<long, double> sunshineByHour)
{
    public double SunshineAt(DateTimeOffset time) =>
        sunshineByHour.GetValueOrDefault(time.ToUnixTimeSeconds() / 3600);

    public static Forecast Read(JsonElement json)
    {
        var hourly = json.GetProperty("hourly");
        var ends = hourly.GetProperty("time").EnumerateArray().Select(t => t.GetInt64());
        var seconds = hourly.GetProperty("sunshine_duration").EnumerateArray()
            .Select(s => s.ValueKind == JsonValueKind.Number ? s.GetDouble() : 0);
        return new Forecast(ends.Zip(seconds).ToDictionary(hour => hour.First / 3600 - 1, hour => hour.Second / 3600));
    }
}

public class ForecastClient(HttpClient http, IMemoryCache cache)
{
    public const double Latitude = 52.2550;
    public const double Longitude = 6.1639;
    public const int Days = 5;

    private static readonly string Url = FormattableString.Invariant(
        $"https://api.open-meteo.com/v1/forecast?latitude={Latitude}&longitude={Longitude}&hourly=sunshine_duration&timezone=Europe%2FAmsterdam&timeformat=unixtime&forecast_days={Days + 1}");

    public async Task<Forecast> GetAsync() =>
        (await cache.GetOrCreateAsync("forecast", async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(15);
            return Forecast.Read(await http.GetFromJsonAsync<JsonElement>(Url));
        }))!;
}
