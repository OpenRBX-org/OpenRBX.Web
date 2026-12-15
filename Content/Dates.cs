using System.Globalization;

namespace OpenRBX.Web.Content;

public static class Dates
{
    public static string? Short(string? date)
    {
        return DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed)
            ? parsed.ToString("dd MMM yyyy", CultureInfo.InvariantCulture)
            : date;
    }

    public static string Day(long seconds)
    {
        return DateTimeOffset.FromUnixTimeSeconds(seconds).ToLocalTime().ToString("dd MMM yyyy", CultureInfo.InvariantCulture);
    }

    public static string Minute(long seconds)
    {
        return DateTimeOffset.FromUnixTimeSeconds(seconds).ToLocalTime().ToString("dd MMM yyyy HH:mm", CultureInfo.InvariantCulture);
    }

    public static string Machine(long seconds)
    {
        return DateTimeOffset.FromUnixTimeSeconds(seconds).ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture);
    }
}
