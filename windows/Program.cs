using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Reflection;

namespace Paperkit;

internal sealed partial class MainWindow : Form
{
    private const string Home = "https://paperkit.invalid/";
    private readonly WebView2 browser = new() { Dock = DockStyle.Fill };
    private readonly bool selfTest = Environment.GetCommandLineArgs().Contains("--self-test");

    public MainWindow()
    {
        Text = "Paperkit";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1330, 870);
        MinimumSize = new Size(640, 520);
        Controls.Add(browser);
        if (selfTest)
        {
            Opacity = 0;
            ShowInTaskbar = false;
            Environment.ExitCode = 1;
        }
    }

    protected override async void OnLoad(EventArgs args)
    {
        base.OnLoad(args);
        try
        {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Paperkit", "Browser");
            var env = await CoreWebView2Environment.CreateAsync(null, profile);
            await browser.EnsureCoreWebView2Async(env);
            var web = browser.CoreWebView2;
            web.Settings.AreDevToolsEnabled = false;
            web.Settings.IsStatusBarEnabled = false;
            web.Settings.AreDefaultContextMenusEnabled = false;
            web.Settings.AreHostObjectsAllowed = false;
            web.Settings.IsWebMessageEnabled = false;
            web.DownloadStarting += StartSave;
            web.NavigationStarting += (_, e) => e.Cancel = e.Uri != Home && !e.Uri.StartsWith("blob:" + Home);
            web.NewWindowRequested += (_, e) => e.Handled = true;
            web.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
            web.AddWebResourceRequestedFilter("https://*/*", CoreWebView2WebResourceContext.All);
            web.AddWebResourceRequestedFilter("http://*/*", CoreWebView2WebResourceContext.All);
            web.WebResourceRequested += (_, e) =>
            {
                if (IsModelDownload(e.Request)) return;
                e.Response = e.Request.Uri == Home
                    ? env.CreateWebResourceResponse(Assembly.GetExecutingAssembly().GetManifestResourceStream("Paperkit.html"), 200, "OK",
                        "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'unsafe-inline'; worker-src blob:; font-src data: blob:; img-src data: blob:; connect-src https://bergamot.s3.amazonaws.com/models/ https://huggingface.co/minishlab/potion-base-8M/ https://*.cdn.hf.co https://*.xethub.hf.co")
                    : env.CreateWebResourceResponse(null, 403, "Offline", "");
            };
            if (selfTest)
            {
                web.NavigationCompleted += async (_, e) =>
                {
                    try
                    {
                        if (e.IsSuccess && await VerifyAsync(web)) Environment.ExitCode = 0;
                    }
                    finally { Close(); }
                };
            }
            web.Navigate(Home);
        }
        catch (Exception ex)
        {
            if (!selfTest) MessageBox.Show("Paperkit needs Microsoft Edge WebView2 Runtime.\n" + ex.Message, Text);
            Close();
        }
    }

    private static bool IsModelDownload(CoreWebView2WebResourceRequest request)
    {
        if (request.Method != "GET" || !Uri.TryCreate(request.Uri, UriKind.Absolute, out var uri)
            || uri.Scheme != "https" || !uri.IsDefaultPort) return false;
        return uri.Host switch
        {
            "bergamot.s3.amazonaws.com" => uri.AbsolutePath.StartsWith("/models/", StringComparison.Ordinal),
            "huggingface.co" => uri.AbsolutePath.StartsWith("/minishlab/potion-base-8M/", StringComparison.Ordinal) ||
                               uri.AbsolutePath.StartsWith("/api/resolve-cache/models/minishlab/potion-base-8M/", StringComparison.Ordinal),
            _ => uri.Host.EndsWith(".cdn.hf.co", StringComparison.OrdinalIgnoreCase) ||
                 uri.Host.EndsWith(".xethub.hf.co", StringComparison.OrdinalIgnoreCase)
        };
    }

    // Exercise the packaged resources, PDF worker and export in the actual Windows host.
    private async Task<bool> VerifyAsync(CoreWebView2 web)
    {
        var started = await web.ExecuteScriptAsync("""
            (() => {
              const cards = [...document.querySelectorAll('.card')];
              if (cards.length !== 37) return false;
              cards.find(c => c.querySelector('h4').textContent === 'Rotate PDF').click();
              return true;
            })()
            """);
        if (started != "true") return false;
        await Task.Delay(300);
        await web.ExecuteScriptAsync("""
            (() => {
              const input = document.querySelector('.workspace > input[type=file]');
              const pdf = ['%PDF-1.4',
                '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
                '2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj',
                '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] >> endobj',
                'trailer << /Root 1 0 R /Size 4 >>','%%EOF'].join('\n');
              const data = new DataTransfer();
              data.items.add(new File([pdf], 'test.pdf', {type:'application/pdf'}));
              input.files = data.files;
              input.dispatchEvent(new Event('change', {bubbles:true}));
            })()
            """);
        for (int i = 0; i < 60; i++)
        {
            await Task.Delay(250);
            var state = await web.ExecuteScriptAsync("""
                (() => {
                  if (document.querySelector('.error')) return -1;
                  if (document.querySelector('.done a')?.href.startsWith('blob:')) return 1;
                  if (document.querySelector('.preview img')?.naturalWidth)
                    document.querySelector('.controls button.primary')?.click();
                  return 0;
                })()
                """);
            if (state == "1")
            {
                await web.ExecuteScriptAsync("document.querySelector('.done a').click()");
                return await testSaved.Task.WaitAsync(TimeSpan.FromSeconds(20));
            }
            if (state == "-1") return false;
        }
        return false;
    }

    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new MainWindow());
    }
}
