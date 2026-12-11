using System.Numerics;

namespace SunToday.Api;

public class Neighbourhood(IReadOnlyList<Building> buildings)
{
    private static readonly Vector3 Down = -Vector3.UnitZ;

    public bool IsShaded(Vector3 spot, Vector3 sun) => buildings.Any(b => b.Blocks(spot, sun));

    public bool IsCovered(Vector3 spot) => IsShaded(spot, Vector3.UnitZ);

    public Building? HomeAt(Vector2 place)
    {
        var sky = new Vector3(place, 500);
        return buildings.FirstOrDefault(b => b.Blocks(sky, Down));
    }
}
