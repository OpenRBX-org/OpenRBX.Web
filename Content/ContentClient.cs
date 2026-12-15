using YamlDotNet.RepresentationModel;

namespace OpenRBX.Web.Content;

public sealed record TocEntry(string Name, string Href, string? Date);

public sealed record Document(string Title, string? Created, string? Author, string? Image, string Body);

public sealed class ContentClient(HttpClient http)
{
    public async Task<IReadOnlyList<TocEntry>> GetToc(string path)
    {
        var text = await GetText(path);
        if (text is null)
        {
            return [];
        }

        var entries = new List<TocEntry>();
        if (Parse(text) is YamlMappingNode root && Child(root, "items") is YamlSequenceNode items)
        {
            foreach (var item in items.OfType<YamlMappingNode>())
            {
                var name = Scalar(item, "name");
                var href = Scalar(item, "href");
                if (name is not null && href is not null)
                {
                    entries.Add(new TocEntry(name, href, Scalar(item, "date")));
                }
            }
        }
        return entries;
    }

    public async Task<Document?> GetDocument(string path)
    {
        var text = await GetText(path);
        if (text is null)
        {
            return null;
        }

        string? title = null;
        string? created = null;
        string? author = null;
        string? image = null;
        var body = text;
        if (text.StartsWith("---", StringComparison.Ordinal))
        {
            var end = text.IndexOf("\n---", 3, StringComparison.Ordinal);
            if (end > 0)
            {
                if (Parse(text[3..end]) is YamlMappingNode front)
                {
                    title = Scalar(front, "title");
                    created = Scalar(front, "created");
                    author = Scalar(front, "author");
                    image = Scalar(front, "image");
                }
                var next = text.IndexOf('\n', end + 1);
                body = next < 0 ? "" : text[(next + 1)..];
            }
        }
        return new Document(title ?? Path.GetFileNameWithoutExtension(path), created, author, image, body);
    }

    private async Task<string?> GetText(string path)
    {
        using var response = await http.GetAsync(path);
        if (!response.IsSuccessStatusCode || response.Content.Headers.ContentType?.MediaType == "text/html")
        {
            return null;
        }
        return await response.Content.ReadAsStringAsync();
    }

    private static YamlNode? Parse(string text)
    {
        var stream = new YamlStream();
        try
        {
            stream.Load(new StringReader(text));
        }
        catch (YamlDotNet.Core.YamlException)
        {
            return null;
        }
        return stream.Documents.Count > 0 ? stream.Documents[0].RootNode : null;
    }

    private static YamlNode? Child(YamlMappingNode node, string key)
    {
        return node.Children.TryGetValue(new YamlScalarNode(key), out var value) ? value : null;
    }

    private static string? Scalar(YamlMappingNode node, string key)
    {
        return (Child(node, key) as YamlScalarNode)?.Value;
    }
}
