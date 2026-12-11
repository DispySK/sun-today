using System.Globalization;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Caching.Memory;

namespace SunToday.Api;

public record Address(string Id, string Name, double X, double Y);

public class AddressClient(HttpClient http, IMemoryCache cache)
{
    private const string Base = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/";
    private const string Fields = "fl=id,weergavenaam,centroide_rd,woonplaatsnaam";

    public async Task<IReadOnlyList<Address>> SearchAsync(string text) =>
        await ReadAsync($"free?q={Uri.EscapeDataString(text)}&fq=type:adres&fq=woonplaatsnaam:Deventer&rows=6&{Fields}");

    public async Task<Address?> NearestAsync(double x, double y) =>
        (await ReadAsync(string.Create(CultureInfo.InvariantCulture, $"reverse?X={x}&Y={y}&type=adres&distance=50&rows=1&{Fields}"))).FirstOrDefault();

    public async Task<Address?> FindAsync(string id)
    {
        if (!id.StartsWith("adr-")) return null;
        if (cache.TryGetValue(id, out Address? known)) return known;
        return (await ReadAsync($"lookup?id={Uri.EscapeDataString(id)}&{Fields}")).FirstOrDefault();
    }

    private async Task<IReadOnlyList<Address>> ReadAsync(string query)
    {
        var answer = await http.GetFromJsonAsync<Answer>(Base + query);
        var addresses = answer!.Response.Docs
            .Where(d => d.City == "Deventer" && d.Point != null)
            .Select(d =>
            {
                var numbers = d.Point![6..^1].Split(' ');
                return new Address(d.Id, d.Name, Number(numbers[0]), Number(numbers[1]));
            })
            .ToList();
        foreach (var address in addresses) cache.Set(address.Id, address, TimeSpan.FromHours(1));
        return addresses;
    }

    private static double Number(string text) => double.Parse(text, CultureInfo.InvariantCulture);

    private record Answer(Result Response);
    private record Result(List<Doc> Docs);
    private record Doc(
        string Id,
        [property: JsonPropertyName("weergavenaam")] string Name,
        [property: JsonPropertyName("centroide_rd")] string? Point,
        [property: JsonPropertyName("woonplaatsnaam")] string? City);
}
