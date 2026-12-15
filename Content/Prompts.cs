using Microsoft.JSInterop;

namespace OpenRBX.Web.Content;

public static class Prompts
{
    public static async Task<bool> Confirm(this IJSRuntime script, string question)
    {
        try
        {
            return await script.InvokeAsync<bool>("confirm", question);
        }
        catch (JSException)
        {
            return false;
        }
    }
}
