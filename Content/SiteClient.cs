using System.Net.Http.Json;
using System.Text.Json;

namespace OpenRBX.Web.Content;

public sealed record Account(string Name, bool Admin, bool Moderator);

public sealed record Session(Account? User, string? Turnstile);

public sealed record Failure(string? Error);

public sealed record Done;

public sealed record Reply<T>(T? Value, string? Error)
    where T : class;

public sealed record LatestThread(long Id, string Title, long At, string Author);

public sealed record ForumSummary(long Id, string Name, string Description, long Threads, long Posts, LatestThread? Latest);

public sealed record ForumList(IReadOnlyList<ForumSummary> Forums);

public sealed record ForumHead(long Id, string Name, string Description);

public sealed record ThreadSummary(long Id, string Title, long Replies, long Views, bool Locked, bool Pinned, long At, string Author, string Latest);

public sealed record ThreadPage(ForumHead Forum, int Page, int Pages, IReadOnlyList<ThreadSummary> Threads);

public sealed record ThreadHead(long Id, string Title, bool Locked, bool Pinned, long Forum, string ForumName);

public sealed record Post(long Id, string Body, long Created, string Author, long Posts, long Joined, bool Moderator, bool Banned);

public sealed record PostPage(ThreadHead Thread, int Page, int Pages, long? First, IReadOnlyList<Post> Posts);

public sealed record NewThread(long Thread);

public sealed record NewPost(int Page);

public sealed record Server(long Id, string Name, string Address, int Port, bool Web, int Players, int Capacity);

public sealed record ServerList(IReadOnlyList<Server> Servers);

public sealed record Report(long Id, long Server, string Name, string Comment, IReadOnlyList<string> Messages, long At, bool Listed, bool Hidden);

public sealed record ReportPage(int Page, int Pages, IReadOnlyList<Report> Reports);

public sealed record Dump(string Key, string Name, long Size, long At);

public sealed record DumpList(IReadOnlyList<Dump> Dumps);

public sealed class SiteClient(HttpClient http)
{
    private const string Unreachable = "Couldn't reach the server. Try again in a bit.";

    private Task? loading;

    public event Action? Changed;

    public Account? User { get; private set; }

    public string? Turnstile { get; private set; }

    public Task Load()
    {
        return loading ??= Accept(Get<Session>("api/session"));
    }

    public Task<string?> LogIn(string name, string password)
    {
        return Accept(Send<Session>(HttpMethod.Post, "api/session", new { name, password }));
    }

    public Task<string?> Register(string name, string password, string challenge)
    {
        return Accept(Send<Session>(HttpMethod.Post, "api/users", new { name, password, challenge }));
    }

    public async Task<string?> LogOut()
    {
        var reply = await Send<Done>(HttpMethod.Delete, "api/session");
        if (reply.Value is not null)
        {
            User = null;
            Changed?.Invoke();
        }
        return reply.Error;
    }

    public Task<Reply<T>> Get<T>(string path)
        where T : class
    {
        return Send<T>(HttpMethod.Get, path);
    }

    public async Task<Reply<T>> Send<T>(HttpMethod method, string path, object? body = null)
        where T : class
    {
        using var request = new HttpRequestMessage(method, path);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body, body.GetType());
        }
        try
        {
            using var response = await http.SendAsync(request);
            if (response.Content.Headers.ContentType?.MediaType != "application/json")
            {
                return new Reply<T>(null, Unreachable);
            }
            if (!response.IsSuccessStatusCode)
            {
                return new Reply<T>(null, (await response.Content.ReadFromJsonAsync<Failure>())?.Error ?? Unreachable);
            }
            var value = await response.Content.ReadFromJsonAsync<T>();
            return new Reply<T>(value, value is null ? Unreachable : null);
        }
        catch (Exception error) when (error is HttpRequestException or JsonException or TaskCanceledException)
        {
            return new Reply<T>(null, Unreachable);
        }
    }

    private async Task<string?> Accept(Task<Reply<Session>> pending)
    {
        var reply = await pending;
        if (reply.Value is not null)
        {
            User = reply.Value.User;
            Turnstile = reply.Value.Turnstile ?? Turnstile;
            Changed?.Invoke();
        }
        return reply.Error;
    }
}
