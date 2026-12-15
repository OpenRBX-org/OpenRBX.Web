using System.Net.Http.Json;
using System.Text.Json.Serialization;

namespace OpenRBX.Web.Content;

public sealed record ReleaseAsset(
    [property: JsonPropertyName("name")] string Name,
    [property: JsonPropertyName("size")] long Size,
    [property: JsonPropertyName("browser_download_url")] string Url
);

public sealed record Release(
    [property: JsonPropertyName("published_at")] DateTimeOffset Published,
    [property: JsonPropertyName("assets")] IReadOnlyList<ReleaseAsset> Assets
);

public sealed class ReleaseClient
{
    public const string Page = "https://github.com/OpenRBX-org/OpenRBX/releases/tag/continuous";

    private const string Api = "https://api.github.com/repos/OpenRBX-org/OpenRBX/releases/tags/continuous";

    private readonly HttpClient http = new();

    public async Task<Release?> GetContinuous()
    {
        try
        {
            return await http.GetFromJsonAsync<Release>(Api);
        }
        catch (HttpRequestException)
        {
            return null;
        }
    }
}
