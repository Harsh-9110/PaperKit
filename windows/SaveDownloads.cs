using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
using System.Text.Json;

namespace Paperkit;

internal sealed partial class MainWindow
{
    private readonly TaskCompletionSource<bool> testSaved = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private StatusStrip? notice;

    private void StartSave(object? sender, CoreWebView2DownloadStartingEventArgs args)
    {
        args.Handled = true;
        var op = args.DownloadOperation;
        if (browser.CoreWebView2.Source != Home || !op.Uri.StartsWith("blob:" + Home, StringComparison.Ordinal))
        {
            args.Cancel = true;
            return;
        }
        // Show the modal dialog outside WebView2's event callback.
        var deferral = args.GetDeferral();
        BeginInvoke(() =>
        {
            try
            {
                var target = selfTest
                    ? Path.Combine(Path.GetTempPath(), $"Paperkit-{Guid.NewGuid():N}.pdf")
                    : ChooseDestination(Path.GetFileName(args.ResultFilePath));
                if (target == null)
                {
                    args.Cancel = true;
                    return;
                }
                args.ResultFilePath = target;
                op.StateChanged += Finished;
                void Finished(object? sender, object e)
                {
                    if (op.State == CoreWebView2DownloadState.InProgress) return;
                    op.StateChanged -= Finished;
                    if (IsDisposed || Disposing) return;
                    var saved = op.State == CoreWebView2DownloadState.Completed && File.Exists(target);
                    if (selfTest)
                    {
                        try
                        {
                            testSaved.TrySetResult(saved && File.ReadAllBytes(target).AsSpan().StartsWith("%PDF-"u8));
                            if (saved) File.Delete(target);
                        }
                        catch (IOException) { testSaved.TrySetResult(false); }
                        return;
                    }
                    var detail = JsonSerializer.Serialize(new { url = op.Uri, saved });
                    _ = browser.CoreWebView2.ExecuteScriptAsync(
                        $"window.dispatchEvent(new CustomEvent('paperkit-download', {{detail:{detail}}}))");
                    if (saved) ShowSavedFile(target);
                    else MessageBox.Show(this, "Could not save the file. Choose another folder and try again.", Text);
                }
            }
            catch (Exception ex)
            {
                args.Cancel = true;
                if (selfTest) testSaved.TrySetResult(false);
                else MessageBox.Show(this, ex.Message, "Save a copy");
            }
            finally { deferral.Complete(); }
        });
    }

    private string? ChooseDestination(string name)
    {
        var extension = Path.GetExtension(name).ToLowerInvariant();
        if (extension is not (".pdf" or ".zip" or ".txt" or ".jpg" or ".jpeg" or ".png" or ".md" or ".docx" or ".xlsx" or ".pptx"))
            throw new InvalidOperationException("Unknown export format.");
        using var dialog = new SaveFileDialog
        {
            Title = "Save a copy",
            FileName = name,
            DefaultExt = extension[1..],
            Filter = $"{extension[1..].ToUpperInvariant()} files (*{extension})|*{extension}",
            AddExtension = true, OverwritePrompt = true, RestoreDirectory = true,
            CheckPathExists = true, ValidateNames = true,
        };
        while (dialog.ShowDialog(this) == DialogResult.OK)
        {
            if (Path.GetExtension(dialog.FileName).Equals(extension, StringComparison.OrdinalIgnoreCase))
                return dialog.FileName;
            MessageBox.Show(this, $"Use {extension} as the file extension.", Text);
        }
        return null;
    }

    private void ShowSavedFile(string path)
    {
        notice?.Dispose();
        var bar = new StatusStrip { SizingGrip = false, Padding = new Padding(12, 8, 12, 8) };
        var label = new ToolStripStatusLabel("Saved   " + Path.GetFileName(path))
        {
            Spring = true, TextAlign = ContentAlignment.MiddleLeft, ToolTipText = path
        };
        var open = new ToolStripButton("Open folder");
        var dismiss = new ToolStripButton("×") { AccessibleName = "Dismiss save notification" };
        dismiss.Click += (_, _) => bar.Dispose();
        open.Click += (_, _) =>
        {
            try
            {
                var folder = Path.GetDirectoryName(path);
                if (!Directory.Exists(folder)) throw new DirectoryNotFoundException();
                var explorer = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
                var info = new ProcessStartInfo(explorer) { UseShellExecute = false };
                info.ArgumentList.Add(folder);
                Process.Start(info)?.Dispose();
            }
            catch (Exception ex) when (ex is System.ComponentModel.Win32Exception or IOException or InvalidOperationException)
            {
                MessageBox.Show(this, "Unable to open the saved folder.\n" + path, Text);
            }
        };
        bar.Items.AddRange(new ToolStripItem[] { label, open, dismiss });
        Controls.Add(bar);
        bar.SendToBack();
        notice = bar;
    }
}
