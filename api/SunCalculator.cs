using System.Numerics;

namespace SunToday.Api;

public enum Light { Sun, Maybe, Cloud, Shade }

public record Period(DateTimeOffset From, DateTimeOffset To, Light Light);

public record WindowDay(string Side, int ClearSkyMinutes, int ExpectedMinutes, IReadOnlyList<Period> Periods);

public record SunStep(DateTimeOffset Time, Vector3 Direction);

public static class SunCalculator
{
    public const int StepMinutes = 5;
    private static readonly TimeZoneInfo Dutch = TimeZoneInfo.FindSystemTimeZoneById("Europe/Amsterdam");

    public static DateOnly Today(TimeProvider clock) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Dutch).DateTime);

    public static IReadOnlyList<SunStep> PathOn(DateOnly date, double latitude, double longitude)
    {
        var path = new List<SunStep>();
        var end = Midnight(date.AddDays(1));
        for (var time = Midnight(date); time < end; time = time.AddMinutes(StepMinutes))
        {
            var direction = SunPosition.DirectionAt(time.AddMinutes(StepMinutes / 2.0), latitude, longitude);
            if (direction.Z > 0) path.Add(new SunStep(TimeZoneInfo.ConvertTime(time, Dutch), direction));
        }
        return path;
    }

    public static WindowDay DayAt(Window window, Neighbourhood around, IReadOnlyList<SunStep> path, Forecast forecast)
    {
        var periods = new List<Period>();
        var clear = 0;
        var expected = 0.0;
        foreach (var step in path)
        {
            var shaded = !window.IsTurnedTo(step.Direction) || around.IsShaded(window.Spot, step.Direction);
            var sunshine = forecast.SunshineAt(step.Time);
            if (!shaded)
            {
                clear += StepMinutes;
                expected += StepMinutes * sunshine;
            }
            var light = shaded ? Light.Shade : sunshine >= 0.5 ? Light.Sun : sunshine >= 0.05 ? Light.Maybe : Light.Cloud;
            var until = step.Time.AddMinutes(StepMinutes);
            if (periods.Count > 0 && periods[^1].Light == light) periods[^1] = periods[^1] with { To = until };
            else periods.Add(new Period(step.Time, until, light));
        }
        return new WindowDay(window.Side, clear, (int)Math.Round(expected), periods);
    }

    private static DateTimeOffset Midnight(DateOnly date)
    {
        var local = date.ToDateTime(TimeOnly.MinValue);
        return new DateTimeOffset(local, Dutch.GetUtcOffset(local)).ToUniversalTime();
    }
}
