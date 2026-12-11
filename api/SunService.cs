using System.Numerics;

namespace SunToday.Api;

public record Home(string BuildingId, int? Year, int Floors, int Floor, float Ground);
public record Spot(string Side, float X, float Y, float Z);
public record SunPoint(DateTimeOffset Time, float X, float Y, float Z, double Sunshine);
public record Day(DateOnly Date, int ExpectedMinutes, int ClearSkyMinutes, IReadOnlyList<WindowDay> Windows, IReadOnlyList<SunPoint> Sun);
public record SunAnswer(Address Address, Home Home, IReadOnlyList<Spot> Spots, IReadOnlyList<Day> Days, bool Weather);

public class SunService(AddressClient addresses, ForecastClient forecasts, TileStore tiles, TimeProvider clock)
{
    public async Task<IReadOnlyList<SunPoint>> SkyAsync() =>
        PointsOf(PathOn(SunCalculator.Today(clock)), await forecasts.GetAsync());

    public async Task<SunAnswer?> AnswerAsync(string addressId, int floor)
    {
        var forecastTask = forecasts.GetAsync();
        var address = await addresses.FindAsync(addressId);
        var forecast = await forecastTask;
        if (address == null) return null;

        var around = tiles.Around(address.X, address.Y);
        var home = around.HomeAt(Vector2.Zero);
        if (home == null) return null;

        floor = Math.Clamp(floor, 0, home.Floors - 1);
        var windows = WindowFinder.Find(home, around, Vector2.Zero, floor);
        var today = SunCalculator.Today(clock);
        var paths = Enumerable.Range(0, ForecastClient.Days)
            .Select(today.AddDays)
            .ToDictionary(date => date, PathOn);

        var days = paths.AsParallel().AsOrdered().Select(path =>
        {
            var results = windows
                .Select(w => SunCalculator.DayAt(w, around, path.Value, forecast))
                .OrderByDescending(d => d.ExpectedMinutes).ThenByDescending(d => d.ClearSkyMinutes)
                .ToList();
            return new Day(path.Key,
                results.Select(r => r.ExpectedMinutes).DefaultIfEmpty().Max(),
                results.Select(r => r.ClearSkyMinutes).DefaultIfEmpty().Max(),
                results,
                PointsOf(path.Value, forecast));
        }).ToList();

        return new SunAnswer(
            address,
            new Home(home.Id, home.Year, home.Floors, floor, home.Ground),
            windows.Select(w => new Spot(w.Side, w.Spot.X, w.Spot.Y, w.Spot.Z)).ToList(),
            days,
            forecast.Known);
    }

    private static IReadOnlyList<SunStep> PathOn(DateOnly date) =>
        SunCalculator.PathOn(date, ForecastClient.Latitude, ForecastClient.Longitude);

    private static List<SunPoint> PointsOf(IReadOnlyList<SunStep> path, Forecast forecast) =>
        path.Select(s => new SunPoint(s.Time, s.Direction.X, s.Direction.Y, s.Direction.Z, forecast.SunshineAt(s.Time))).ToList();
}
