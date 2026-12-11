using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace SunToday.Api;

public class Forecast(IReadOnlyDictionary<long, double> sunshineByHour, bool known = true)
{
    public static readonly Forecast ClearSky = new(new Dictionary<long, double>(), false);

    public bool Known => known;

    public double SunshineAt(DateTimeOffset time) =>
        known ? sunshineByHour.GetValueOrDefault(time.ToUnixTimeSeconds() / 3600) : 1;

    public static Forecast Read(JsonElement json)
    {
        var hourly = json.GetProperty("hourly");
        var ends = hourly.GetProperty("time").EnumerateArray().Select(t => t.GetInt64());
        var seconds = hourly.GetProperty("sunshine_duration").EnumerateArray()
            .Select(s => s.ValueKind == JsonValueKind.Number ? s.GetDouble() : 0);
        return new Forecast(ends.Zip(seconds).ToDictionary(hour => hour.First / 3600 - 1, hour => hour.Second / 3600));
    }
}

public class ForecastClient(HttpClient http, IMemoryCache cache, ILogger<ForecastClient> log)
{
    public const double Latitude = 52.2550;
    public const double Longitude = 6.1639;
    public const int Days = 5;

    private static readonly string Url = FormattableString.Invariant(
        $"https://api.open-meteo.com/v1/forecast?latitude={Latitude}&longitude={Longitude}&hourly=sunshine_duration&timezone=Europe%2FAmsterdam&timeformat=unixtime&forecast_days={Days + 1}");

    public async Task<Forecast> GetAsync()
    {
        if (cache.TryGetValue("forecast", out Forecast? saved) && saved != null) return saved;
        try
        {
            var fresh = Forecast.Read(await http.GetFromJsonAsync<JsonElement>(Url));
            cache.Set("forecast-last", fresh, TimeSpan.FromHours(6));
            return cache.Set("forecast", fresh, TimeSpan.FromMinutes(15));
        }
        catch (Exception error)
        {
            log.LogWarning("Weather forecast is not answering: {Reason}", error.Message);
            var fallback = cache.Get<Forecast>("forecast-last") ?? Forecast.ClearSky;
            return cache.Set("forecast", fallback, TimeSpan.FromMinutes(2));
        }
    }
}
