using System.Net;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using SunToday.Api;

namespace SunToday.Tests;

public class ForecastTests
{
    private const string OneHour = """{"hourly":{"time":[7200],"sunshine_duration":[1800]}}""";

    private class FakeWeather(params HttpResponseMessage[] answers) : HttpMessageHandler
    {
        private int asked;

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token) =>
            Task.FromResult(answers[Math.Min(asked++, answers.Length - 1)]);
    }

    private static ForecastClient ClientWith(IMemoryCache cache, params HttpResponseMessage[] answers) =>
        new(new HttpClient(new FakeWeather(answers)), cache, NullLogger<ForecastClient>.Instance);

    [Fact]
    public async Task Too_many_requests_gives_a_clear_sky()
    {
        var forecast = await ClientWith(new MemoryCache(new MemoryCacheOptions()), new HttpResponseMessage(HttpStatusCode.TooManyRequests)).GetAsync();

        Assert.False(forecast.Known);
        Assert.Equal(1, forecast.SunshineAt(DateTimeOffset.UnixEpoch));
    }

    [Fact]
    public async Task Failure_keeps_the_last_good_forecast()
    {
        var cache = new MemoryCache(new MemoryCacheOptions());
        await ClientWith(cache, new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(OneHour) }).GetAsync();
        cache.Remove("forecast");

        var forecast = await ClientWith(cache, new HttpResponseMessage(HttpStatusCode.TooManyRequests)).GetAsync();

        Assert.True(forecast.Known);
        Assert.Equal(0.5, forecast.SunshineAt(DateTimeOffset.UnixEpoch.AddHours(1)));
    }
}
