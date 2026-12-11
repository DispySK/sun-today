using System.Numerics;

namespace SunToday.Api;

public readonly record struct Triangle(Vector3 A, Vector3 B, Vector3 C)
{
    public Vector3 Normal => Vector3.Normalize(Vector3.Cross(B - A, C - A));

    public bool IsHitBy(Vector3 from, Vector3 direction)
    {
        var ab = B - A;
        var ac = C - A;
        var p = Vector3.Cross(direction, ac);
        var scale = Vector3.Dot(ab, p);
        if (Math.Abs(scale) < 1e-7f) return false;

        var toStart = from - A;
        var u = Vector3.Dot(toStart, p) / scale;
        if (u < 0 || u > 1) return false;

        var q = Vector3.Cross(toStart, ab);
        var v = Vector3.Dot(direction, q) / scale;
        if (v < 0 || u + v > 1) return false;

        return Vector3.Dot(ac, q) / scale > 0.001f;
    }
}

public class Building
{
    private readonly Triangle[] _all;
    private readonly Vector3 _middle;
    private readonly float _radius;

    public Building(string id, int? year, int? floors, float ground, Triangle[] walls, Triangle[] roofs)
    {
        Id = id;
        Year = year;
        Ground = ground;
        Walls = walls;
        _all = [.. walls, .. roofs];

        var points = _all.SelectMany(t => new[] { t.A, t.B, t.C }).ToArray();
        var low = points.Aggregate(Vector3.Min);
        var high = points.Aggregate(Vector3.Max);
        _middle = (low + high) / 2;
        _radius = Vector3.Distance(low, high) / 2;
        Floors = Math.Max(1, floors ?? (int)Math.Round((high.Z - ground) / 3));
    }

    public string Id { get; }
    public int? Year { get; }
    public int Floors { get; }
    public float Ground { get; }
    public Triangle[] Walls { get; }

    public bool Blocks(Vector3 from, Vector3 direction)
    {
        var toMiddle = _middle - from;
        var along = Vector3.Dot(toMiddle, direction);
        if (along < -_radius) return false;
        if (toMiddle.LengthSquared() - along * along > _radius * _radius * 1.01f) return false;

        foreach (var triangle in _all)
            if (triangle.IsHitBy(from, direction)) return true;
        return false;
    }

}
