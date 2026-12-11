using System.IO.Compression;
using System.Numerics;
using System.Text.Json;

namespace SunToday.Api;

public class TileStore(string folder)
{
    private const int Size = 250;
    private const int Reach = 2;

    public Neighbourhood Around(double x, double y)
    {
        var column = (int)Math.Floor(x / Size);
        var row = (int)Math.Floor(y / Size);
        var names =
            from c in Enumerable.Range(column - Reach, Reach * 2 + 1)
            from r in Enumerable.Range(row - Reach, Reach * 2 + 1)
            select (c, r);
        return new Neighbourhood(names.AsParallel().SelectMany(n => Read(n.c, n.r, x, y)).ToList());
    }

    private List<Building> Read(int column, int row, double x, double y)
    {
        var file = Path.Combine(folder, $"{column}_{row}.json.gz");
        if (!File.Exists(file)) return [];

        using var stream = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        var rows = JsonSerializer.Deserialize<List<Row>>(stream, JsonSerializerOptions.Web)!;
        var corner = new Vector3((float)(column * Size - x), (float)(row * Size - y), 0);
        return rows.Select(r => r.ToBuilding(corner)).ToList();
    }

    private record Row(string Id, int? Year, double? Floors, float Ground, int[] Points, int[] Walls, int[] Roofs)
    {
        public Building ToBuilding(Vector3 corner)
        {
            Vector3 Point(int i) => corner + new Vector3(Points[i * 3], Points[i * 3 + 1], Points[i * 3 + 2]) / 100;
            Triangle[] Triangles(int[] ids) => ids.Chunk(3).Select(t => new Triangle(Point(t[0]), Point(t[1]), Point(t[2]))).ToArray();
            return new Building(Id, Year, (int?)Floors, Ground, Triangles(Walls), Triangles(Roofs));
        }
    }
}
