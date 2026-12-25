# Only run on a fresh GitHub-hosted machine. No signing material leaves the runner.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or
    $env:GITHUB_REF -ne 'refs/heads/main') { throw 'Disposable hosted main branch runner required' }
$name = 'Paperkit.PackagingTest'
if (Get-AppxPackage -Name $name) { throw 'Expected a clean runner' }
$sign = (Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\signtool.exe" |
    Sort-Object { [version]$_.Directory.Parent.Name } -Descending | Select-Object -First 1).FullName
$dir = Join-Path $env:RUNNER_TEMP ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null

# Start via the registered app ID with the native host's built-in self-test.
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class PaperkitActivation {
    [ComImport, Guid("2e941141-7f97-4756-ba1d-9decde894a3d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IApplicationActivationManager {
        void ActivateApplication([MarshalAs(UnmanagedType.LPWStr)] string id,
            [MarshalAs(UnmanagedType.LPWStr)] string args, uint flags, out uint pid);
    }
    public static int Launch(string id) {
        var cls = Type.GetTypeFromCLSID(new Guid("45BA127D-10A8-46EA-8AB7-56EA9078943C"));
        var manager = (IApplicationActivationManager)Activator.CreateInstance(cls);
        uint pid;
        manager.ActivateApplication(id, "--self-test", 0, out pid);
        return (int)pid;
    }
}
'@
$cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject 'CN=Paperkit Packaging Test' -KeyExportPolicy NonExportable -CertStoreLocation Cert:\CurrentUser\My -NotAfter (Get-Date).AddHours(2)
try {
    Export-Certificate -Cert $cert -FilePath "$dir\test.cer" | Out-Null
    Import-Certificate -FilePath "$dir\test.cer" -CertStoreLocation Cert:\LocalMachine\TrustedPeople | Out-Null
    $latest = (Get-Content "$PSScriptRoot\..\package.json" -Raw | ConvertFrom-Json).version + '.0'
    foreach ($version in '0.6.0.0',$latest) {
        $file = "$dir\$version.msix"
        Copy-Item -LiteralPath "$PSScriptRoot\..\release\store\Paperkit-$version-x64-TEST-ONLY.msix" -Destination $file
        & $sign sign /fd SHA256 /sha1 $cert.Thumbprint $file
        if ($LASTEXITCODE) { throw 'Test signing failed' }
        & $sign verify /pa $file
        if ($LASTEXITCODE) { throw 'Signature verification failed' }
        Add-AppxPackage -Path $file
        $app = Get-AppxPackage -Name $name
        if ($app.Version -ne $version -or $app.Publisher -ne $cert.Subject) { throw 'Registration mismatch' }
        Write-Host "Installed $($app.PackageFullName)"
        $appPid = [PaperkitActivation]::Launch("$($app.PackageFamilyName)!Paperkit")
        $process = Get-Process -Id $appPid
        [void]$process.Handle
        if (!$process.WaitForExit(90000)) { throw 'Packaged WebView2 self-test timed out' }
        if ($process.ExitCode -ne 0) { throw "Windows PDF rotation failed with exit $($process.ExitCode)" }
        Write-Host "Packaged Windows PDF rotation passed for $version"
    }
} finally {
    try {
        Get-AppxPackage -Name $name | Where-Object Publisher -eq $cert.Subject | Remove-AppxPackage
    } finally {
        Remove-Item -LiteralPath "Cert:\LocalMachine\TrustedPeople\$($cert.Thumbprint)" -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath "Cert:\CurrentUser\My\$($cert.Thumbprint)" -DeleteKey
    }
}
if (Get-AppxPackage -Name $name) { throw 'Uninstall failed' }
Write-Host 'Verified uninstall'
