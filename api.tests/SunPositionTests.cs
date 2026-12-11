using SunToday.Api;

namespace SunToday.Tests;

public class SunPositionTests
{
    private static double HighestOn(int month, int day) =>
        SunCalculator.PathOn(new DateOnly(2026, month, day), 52.255, 6.164)
            .Max(s => Math.Asin(s.Direction.Z) * 180 / Math.PI);

    [Theory]
    [InlineData(3, 20, 37.7)]
    [InlineData(6, 21, 61.2)]
    [InlineData(12, 21, 14.3)]
    public void Midday_sun_has_the_right_height(int month, int day, double degrees) =>
        Assert.InRange(HighestOn(month, day), degrees - 0.3, degrees + 0.3);

    [Fact]
    public void Sun_rises_in_the_south_east_in_december()
    {
        var first = SunCalculator.PathOn(new DateOnly(2026, 12, 10), 52.255, 6.164)[0];
        Assert.True(first.Direction.X > 0 && first.Direction.Y < 0);
        Assert.InRange(first.Time.TimeOfDay, new TimeSpan(8, 33, 0), new TimeSpan(8, 50, 0));
    }

    [Theory]
    [InlineData(3, 29)]
    [InlineData(10, 25)]
    public void Days_when_the_clock_changes_still_work(int month, int day)
    {
        var path = SunCalculator.PathOn(new DateOnly(2026, month, day), 52.255, 6.164);
        Assert.All(path, s => Assert.Equal(day, s.Time.Day));
        Assert.InRange(path.Count * 5 / 60.0, 9.5, 13);
    }
}
