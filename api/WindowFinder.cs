using System.Numerics;

namespace SunToday.Api;

public record Window(string Side, Vector3 Spot, Vector3 Facing)
{
    public bool IsTurnedTo(Vector3 sun) => Vector3.Dot(Facing, sun) > 0;
}

public static class WindowFinder
{
    private const float FloorHeight = 3;
    private const float EyeHeight = 1.5f;
    private const float OutsideWall = 0.3f;
    private const float Reach = 12;
    private const float SmallestPiece = 0.5f;
    private const int SmallestSide = 2;

    private static readonly string[] Sides =
        ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

    public static IReadOnlyList<Window> Find(Building home, Neighbourhood around, Vector2 address, int floor)
    {
        var height = home.Ground + floor * FloorHeight + EyeHeight;
        var centre = new Vector3(address, height);
        return home.Walls
            .SelectMany(wall => SpotsAlong(wall, height))
            .Where(window => !around.IsCovered(window.Spot))
            .GroupBy(window => window.Side)
            .Where(side => side.Count() >= SmallestSide)
            .Select(side => side.MinBy(window => Vector3.Distance(window.Spot, centre))!)
            .Where(window => Vector3.Distance(window.Spot, centre) <= Reach)
            .ToList();
    }

    private static IEnumerable<Window> SpotsAlong(Triangle wall, float height)
    {
        var ends = new[] { (wall.A, wall.B), (wall.B, wall.C), (wall.C, wall.A) }
            .Where(edge => edge.Item1.Z > height != edge.Item2.Z > height)
            .Select(edge => Vector3.Lerp(edge.Item1, edge.Item2, (height - edge.Item1.Z) / (edge.Item2.Z - edge.Item1.Z)))
            .ToArray();
        if (ends.Length != 2) yield break;

        var length = Vector3.Distance(ends[0], ends[1]);
        if (length < SmallestPiece) yield break;

        var facing = Vector3.Normalize(wall.Normal with { Z = 0 });
        var side = SideOf(facing);
        var steps = (int)Math.Ceiling(length);
        for (var i = 0; i < steps; i++)
            yield return new Window(side, Vector3.Lerp(ends[0], ends[1], (i + 0.5f) / steps) + facing * OutsideWall, facing);
    }

    private static string SideOf(Vector3 facing)
    {
        var degrees = Math.Atan2(facing.X, facing.Y) * 180 / Math.PI + 360;
        return Sides[(int)Math.Round(degrees / 45) % 8];
    }
}
