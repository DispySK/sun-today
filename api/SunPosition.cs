using System.Numerics;

namespace SunToday.Api;

public static class SunPosition
{
    private static readonly DateTimeOffset Start = new(2000, 1, 1, 12, 0, 0, TimeSpan.Zero);

    public static Vector3 DirectionAt(DateTimeOffset time, double latitude, double longitude)
    {
        var days = (time - Start).TotalDays;
        var anomaly = Radians(357.5291 + 0.98560028 * days);
        var wobble = 1.9148 * Math.Sin(anomaly) + 0.02 * Math.Sin(2 * anomaly) + 0.0003 * Math.Sin(3 * anomaly);
        var orbit = anomaly + Radians(wobble + 102.9372 + 180);
        var tilt = Radians(23.4397);
        var declination = Math.Asin(Math.Sin(tilt) * Math.Sin(orbit));
        var ascension = Math.Atan2(Math.Sin(orbit) * Math.Cos(tilt), Math.Cos(orbit));
        var hourAngle = Radians(280.16 + 360.9856235 * days + longitude) - ascension;
        var place = Radians(latitude);

        var east = -Math.Cos(declination) * Math.Sin(hourAngle);
        var north = Math.Cos(place) * Math.Sin(declination) - Math.Sin(place) * Math.Cos(declination) * Math.Cos(hourAngle);
        var up = Math.Sin(place) * Math.Sin(declination) + Math.Cos(place) * Math.Cos(declination) * Math.Cos(hourAngle);
        return new Vector3((float)east, (float)north, (float)up);
    }

    private static double Radians(double degrees) => degrees * Math.PI / 180;
}
