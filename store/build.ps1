[CmdletBinding(DefaultParameterSetName = 'Test')]
param(
    [string]$Archive,
    [string]$SdkBin,
    [switch]$LocalBuild,
    [Parameter(ParameterSetName='Store', Mandatory)][string]$IdentityFile,
    [Parameter(ParameterSetName='Test')][switch]$Baseline
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path $PSScriptRoot
$destination = Join-Path $root 'release\store'
[xml]$manifest = Get-Content "$PSScriptRoot\AppxManifest.xml" -Raw
$package = $manifest.Package
$mode = 'TEST-ONLY'
if ($PSCmdlet.ParameterSetName -eq 'Store') {
    $id = Get-Content -LiteralPath $IdentityFile -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($field in 'Name','Publisher','PublisherDisplayName','DisplayName') {
        $value = $id.$field
        if ($value -isnot [string] -or !$value.Trim() -or $value.Trim() -cne $value -or
            $value -match 'Packaging[. ]?Test|[<>\r\n]|REPLACE_ME') {
            throw "Missing or invalid Partner Center value for $field"
        }
    }
    if ($id.Name -notmatch '^[a-zA-Z0-9.-]{3,50}$' -or !$id.Publisher.StartsWith('CN=') -or
        $id.DisplayName -cne 'PaperKit') { throw 'Verify the reserved name and Partner Center identity' }
    $package.Identity.Name = $id.Name
    $package.Identity.Publisher = $id.Publisher
    $package.Properties.PublisherDisplayName = $id.PublisherDisplayName
    $package.Properties.DisplayName = $id.DisplayName
    $package.Applications.Application.VisualElements.DisplayName = $id.DisplayName
    $mode = 'Store'
} elseif ($Baseline) {
    # Same released executable, older package version for an isolated upgrade test.
    $package.Identity.Version = '0.5.0.0'
}
if (!$SdkBin) {
    $sdk = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\makeappx.exe" |
        Sort-Object { [version]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
    if (!$sdk) { throw 'Install Windows SDK or specify -SdkBin with its x64 tools directory' }
    $SdkBin = $sdk.Directory.FullName
}
$makeappx = (Get-Item -LiteralPath "$SdkBin\makeappx.exe").FullName
$makepri = (Get-Item -LiteralPath "$SdkBin\makepri.exe").FullName
$work = Join-Path $destination ([guid]::NewGuid().ToString('N'))
$stage = Join-Path $work 'stage'
$assets = New-Item -ItemType Directory -Path "$stage\Assets" -Force
if ($LocalBuild) {
    if ($Archive -or $Baseline) { throw 'LocalBuild cannot be combined with Archive or Baseline' }
    $version = (Get-Content "$root\package.json" -Raw | ConvertFrom-Json).version
    if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a three-part release version' }
    $commit = git -C $root rev-parse HEAD
    if ($LASTEXITCODE -or $commit -notmatch '^[0-9a-f]{40}$') { throw 'Cannot identify the current checkout' }
    $package.Identity.Version = "$version.0"
    $source = "$root\release\package"
    if ((Get-Item "$source\Paperkit.exe").VersionInfo.ProductVersion -cne "$version+$commit") {
        throw 'Rebuild and package the current checkout before creating an MSIX'
    }
    foreach ($pair in @('Paperkit.exe','Paperkit.html')) {
        $built = if ($pair -eq 'Paperkit.exe') { "$root\release\Paperkit.exe" } else { "$root\dist\index.html" }
        if ((Get-FileHash -LiteralPath "$source\$pair").Hash -ne (Get-FileHash -LiteralPath $built).Hash) {
            throw 'Local package and build output differ'
        }
    }
} else {
    if (!$Archive) {
        $Archive = "$destination\Paperkit-0.6.0-Windows-x64.zip"
        if (!(Test-Path -LiteralPath $Archive)) {
            Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/Harsh-9110/PaperKit/releases/download/v0.6.0/Paperkit-0.6.0-Windows-x64.zip' -OutFile $Archive
        }
    }
    if ((Get-FileHash -LiteralPath $Archive).Hash -ne '4432cc8efeb23f6f7bebfff27d4d46c94ac57bd2065e643f7cb91ff2a2b3f6db') {
        throw 'Release ZIP checksum mismatch'
    }
    Expand-Archive -LiteralPath $Archive -DestinationPath "$work\source"
    if ((Get-Item "$work\source\Paperkit.exe").VersionInfo.ProductVersion -ne '0.6.0+fe727b9942d4021ea60b0a4a5588fadac04aad32') {
        throw 'Unexpected executable version'
    }
    $source = "$work\source"
}
foreach ($file in 'Paperkit.exe','Windows-Notices.txt','docs\Bergamot-LICENSE.txt') {
    Copy-Item -LiteralPath "$source\$file" -Destination $stage
}
Copy-Item -LiteralPath "$root\PRIVACY.md" -Destination $stage
Add-Type -AssemblyName System.Drawing
function Test-Png([string]$path, [int]$width, [int]$height) {
    $image = [Drawing.Image]::FromFile($path)
    try {
        if ($image.RawFormat.Guid -ne [Drawing.Imaging.ImageFormat]::Png.Guid -or
            $image.Width -ne $width -or $image.Height -ne $height -or
            (Get-Item -LiteralPath $path).Length -gt 50MB) { throw "Invalid Store image $path" }
    } finally { $image.Dispose() }
}
foreach ($size in 44,150,50) {
    $logo = if ($size -eq 50) { 'StoreLogo' } else { "Square$($size)x${size}Logo" }
    foreach ($scale in 1,2,4) {
        $suffix = if ($scale -eq 1) { '' } else { ".scale-$($scale*100)" }
        $file = "$PSScriptRoot\assets\$logo$suffix.png"
        Test-Png $file ($size*$scale) ($size*$scale)
        Copy-Item -LiteralPath $file -Destination $assets.FullName
    }
}
Test-Png "$PSScriptRoot\assets\Listing.png" 300 300
foreach ($screen in '01-library','02-editor','03-summary','04-conversion','05-ocr','06-dark') {
    Test-Png "$PSScriptRoot\screenshots\$screen.png" 1920 1080
}
$manifest.Save("$stage\AppxManifest.xml")
& $makepri createconfig /cf "$work\config.xml" /dq en-US /o | Out-Null
if ($LASTEXITCODE) { throw 'MakePri configuration failed' }
# Keep every scale in this one package for the desktop build.
[xml]$config = Get-Content "$work\config.xml" -Raw
$split = $config.SelectSingleNode('//packaging')
if ($split) {
    [void]$split.ParentNode.RemoveChild($split)
    $config.Save("$work\config.xml")
}
& $makepri new /pr $stage /cf "$work\config.xml" /mn "$stage\AppxManifest.xml" /of "$stage\resources.pri" /o | Out-Null
if ($LASTEXITCODE) { throw 'MakePri indexing failed' }
$filename = "Paperkit-$($package.Identity.Version)-x64-$mode.msix"
& $makeappx pack /d $stage /p "$work\$filename" /no
if ($LASTEXITCODE) { throw 'MSIX creation failed' }
& $makeappx unpack /p "$work\$filename" /d "$work\unpacked" /no
if ($LASTEXITCODE) { throw 'MSIX unpack failed' }
foreach ($item in Get-ChildItem $stage -File -Recurse) {
    $relative = $item.FullName.Substring($stage.Length)
    if ((Get-FileHash -LiteralPath $item.FullName).Hash -ne (Get-FileHash -LiteralPath "$work\unpacked$relative").Hash) {
        throw "Package verification failed for $relative"
    }
}
Copy-Item -LiteralPath "$work\$filename" -Destination $destination -Force
Write-Host "Verified unsigned $mode package and payload"
Get-FileHash -LiteralPath "$destination\$filename"
