# Microsoft Store submission

Paperkit 0.6.0 for Windows x64 uses the executable from the [verified GitHub release](https://github.com/Harsh-9110/PaperKit/releases/tag/v0.6.0). The test package has a separate identity. **Keep every TEST-ONLY package out of Partner Center.** The Store title is **PaperKit**. Upload, publisher review and Microsoft certification are pending.

## Prepare a package

Run PowerShell from the repository root with the Windows SDK installed. To use unpacked SDK build tools, append `-SdkBin <path to the SDK x64 directory>`. To build offline, append `-Archive <path to the original Windows release ZIP>`.

```powershell
./store/build.ps1
```

The script checks the release hash and executable version, validates the images, indexes icon scales and packs the executable, privacy guide and notices. It unpacks the MSIX and compares every file to the input. Outputs and intermediate files are under `release/store`. Use a fresh build directory for each review.

### Current development package

The default build retains the pinned 0.6.0 download. For the current checkout, start from a clean commit, run `npm ci`, `npm run windows`, and `node windows/package.mjs`. Then run `./store/build.ps1 -LocalBuild` for a test package. Add `-IdentityFile ./store/identity.local.json` only for a private Store package. The script checks the executable version against the commit and compares the packaged files with local build outputs. It uses the project version with a fourth component of zero. This does not sign, upload or submit the package.

The [first successful deployment check](https://github.com/Harsh-9110/PaperKit/actions/runs/50577742633) verified activation, PDF rotation, upgrade and removal under the isolated test identity. The Store packaging action uses disposable GitHub-hosted Windows runners. It upgrades from the published 0.6.0 executable to the current checkout. It signs both test copies with a temporary certificate, checks their signatures and tests installation, activation, PDF rotation, upgrade and removal. No signing key or signed development package is published.

Run `npm ci` and then `node store/capture.mjs <path-to-released-Paperkit.html>` with Edge installed to regenerate the four [screenshots](screenshots) and icons. This uses only synthetic documents. It also saves a rotated PDF with browser networking disabled and reopens it to check both pages.

## Associate the Store identity

1. In [Partner Center](https://partner.microsoft.com/dashboard/apps-and-games/overview), select **New product**, choose the MSIX app option, check **PaperKit** and reserve the name if available. Skip this step for the existing product. Confirm any alternative name with the publisher.
2. Open **Product identity**. In a private file named `store/identity.local.json`, enter a JSON object with four string fields. Copy `Name` and `Publisher` from Package/Identity and `PublisherDisplayName` from Package/Properties. Use the reserved title for `DisplayName`. The current build expects **PaperKit**. Leave account credentials, signing material and Store IDs out of the file.
3. Run `./store/build.ps1 -IdentityFile ./store/identity.local.json`. Check all three identity fields in the unpacked AppxManifest.xml against Partner Center. The expected output is `release/store/Paperkit-0.6.0.0-x64-Store.msix`. Microsoft signs the Store distribution. Keep the fourth version component zero and increase the package version for each update.
4. Review the [listing](LISTING.md), public [privacy guide](../PRIVACY.md), support channel, screenshots, WebView2 prerequisite and runFullTrust explanation. Set price to **Free**. Confirm markets, visibility, release timing, publisher contact, distribution rights, age rating questionnaire and required declarations with the publisher.
5. Complete the checks below on a clean Windows PC with a signed test build. Run the Windows App Certification Kit and review its report. Obtain publisher approval before submitting the Store package. Verify delivery through a private audience or package flight before broad availability where available.

## Windows acceptance checks

Record OS build, WebView2 version, package identity and version, SHA-256 and pass or failure for each step. Record any changes needed before public release.

- Install as a standard user. Check the Start icon, launch and confirm all 37 tools appear.
- Disconnect networking. Drop a two-page PDF into Rotate PDF. Cancel a save and retry. Save to a chosen folder with a non-ASCII filename, reopen it in an independent reader, check rotation and verify the original stayed unchanged.
- Verify offline OCR and quick summaries. While connected, install an optional pack and confirm it works after restarting offline. Remove the pack.
- Save a favorite and a batch profile. Close the app, update the same package family, verify the settings survived and repeat the save check.
- Uninstall. Confirm the Start entry and app registration disappear and user exports remain. Check for residual profile data and compare with the privacy guide.
- Repeat install and file checks with the Microsoft-signed download before general release. Browser automation and development signing alone cannot verify Store delivery.

Microsoft references include [name reservation](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/reserve-your-apps-name?pivots=store-installer-msix), the [MSIX readiness checklist](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist) and [listing image requirements](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images).
