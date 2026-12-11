using System.Numerics;
using System.Text.Json;
using SunToday.Api;

namespace SunToday.Tests;

public class SunCalculatorTests
{
    private static readonly Building Home = Shapes.Block(-5, 5, -5, 5, 6);
    private static readonly IReadOnlyList<SunStep> December = SunCalculator.PathOn(new DateOnly(2026, 12, 10), 52.255, 6.164);

    private static WindowDay SideOf(string side, double sunshine, params Building[] neighbours)
    {
        var around = new Neighbourhood([Home, .. neighbours]);
        var window = WindowFinder.Find(Home, around, Vector2.Zero, 0).Single(w => w.Side == side);
        return SunCalculator.DayAt(window, around, December, Shapes.Weather(sunshine));
    }

    [Fact]
    public void Free_south_window_gets_sun_all_day_in_december() =>
        Assert.Equal(December.Count * 5, SideOf("south", 1).ExpectedMinutes);

    [Fact]
    public void North_window_gets_no_sun_in_december() =>
        Assert.Equal(0, SideOf("north", 1).ClearSkyMinutes);

    [Fact]
    public void Tall_neighbour_in_the_south_takes_midday_sun()
    {
        var day = SideOf("south", 1, Shapes.Block(-15, 15, -35, -25, 20));
        Assert.InRange(day.ClearSkyMinutes, 60, December.Count * 5 - 120);
        Assert.Contains(day.Periods, p => p.Light == Light.Shade && p.From.Hour <= 12 && p.To.Hour >= 13);
    }

    [Fact]
    public void Clouds_take_the_sun_away()
    {
        var day = SideOf("south", 0);
        Assert.Equal(0, day.ExpectedMinutes);
        Assert.True(day.ClearSkyMinutes > 400);
        Assert.All(day.Periods, p => Assert.Equal(Light.Cloud, p.Light));
    }

    [Fact]
    public void Wall_shared_with_the_neighbours_has_no_window()
    {
        var around = new Neighbourhood([Home, Shapes.Block(5, 15, -5, 5, 6)]);
        var sides = WindowFinder.Find(Home, around, Vector2.Zero, 0).Select(w => w.Side);
        Assert.Equal(["north", "south", "west"], sides.Order());
    }

    [Fact]
    public void Tiny_dent_in_a_wall_is_not_a_side()
    {
        var dent = new Triangle(new Vector3(-5.1f, -5, 0), new Vector3(-5, -4.9f, 0), new Vector3(-5, -4.9f, 6));
        var home = new Building("dented", 2000, null, 0, [.. Home.Walls, dent, dent, dent], []);
        var sides = WindowFinder.Find(home, new Neighbourhood([home]), Vector2.Zero, 0).Select(w => w.Side);
        Assert.Equal(["east", "north", "south", "west"], sides.Order());
    }

    [Fact]
    public void Sun_cannot_enter_a_window_from_behind()
    {
        var window = new Window("north", new Vector3(0, 0, 2), Vector3.UnitY);
        var day = SunCalculator.DayAt(window, new Neighbourhood([]), December, Shapes.Weather(1));
        Assert.Equal(0, day.ClearSkyMinutes);
    }

    [Fact]
    public void Forecast_hours_count_backwards()
    {
        var json = JsonDocument.Parse("""{"hourly":{"time":[36000,39600],"sunshine_duration":[1800,null]}}""");
        var forecast = Forecast.Read(json.RootElement);
        Assert.Equal(0.5, forecast.SunshineAt(DateTimeOffset.FromUnixTimeSeconds(32400 + 60)));
        Assert.Equal(0, forecast.SunshineAt(DateTimeOffset.FromUnixTimeSeconds(36000 + 60)));
    }
}
