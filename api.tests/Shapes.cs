using System.Numerics;
using SunToday.Api;

namespace SunToday.Tests;

public static class Shapes
{
    public static Building Block(float west, float east, float south, float north, float height)
    {
        Vector3 P(float x, float y, float z) => new(x, y, z);
        Triangle[] Face(Vector3 a, Vector3 b, Vector3 c, Vector3 d) => [new(a, b, c), new(a, c, d)];
        Triangle[] walls =
        [
            .. Face(P(west, south, 0), P(east, south, 0), P(east, south, height), P(west, south, height)),
            .. Face(P(east, south, 0), P(east, north, 0), P(east, north, height), P(east, south, height)),
            .. Face(P(east, north, 0), P(west, north, 0), P(west, north, height), P(east, north, height)),
            .. Face(P(west, north, 0), P(west, south, 0), P(west, south, height), P(west, north, height))
        ];
        var roof = Face(P(west, south, height), P(east, south, height), P(east, north, height), P(west, north, height));
        return new Building("block", 2000, null, 0, walls, roof);
    }

    public static Forecast Weather(double sunshine) =>
        new(Enumerable.Range(0, 24 * 400)
            .ToDictionary(h => new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero).ToUnixTimeSeconds() / 3600 + h, _ => sunshine));
}
