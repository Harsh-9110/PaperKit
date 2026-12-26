# Microsoft Store submission

Partner Center validated the PaperKit 0.9.0.0 x64 MSIX for the free update. The [English listing](LISTING.md) includes the six desktop screenshots in display order, reviewer notes and the runFullTrust explanation. The update was saved as a draft. Certification and publication are separate steps.

## Prepare a package

Run these commands from a clean commit on Windows with the Windows SDK installed.

```powershell
npm ci
npm run windows
node windows/package.mjs
./store/build.ps1 -LocalBuild
```

This creates an unsigned test package with an isolated identity. **Keep every TEST-ONLY package out of Partner Center.** For a Store build, follow the identity instructions below. The script checks the executable version against the commit, verifies all six screenshots and the icons, and compares every file in the unpacked MSIX to the staging directory. Output goes to `release/store`. The build does not sign, upload or submit the package.

Use `-SdkBin <path to the SDK x64 directory>` for unpacked SDK tools. Omitting `-LocalBuild` selects the pinned [0.6.0 release](https://github.com/Harsh-9110/PaperKit/releases/tag/v0.6.0) for upgrade tests. Supply `-Archive <path to the 0.6.0 Windows ZIP>` to run that baseline build offline.

The [first successful deployment check](https://github.com/Harsh-9110/PaperKit/actions/runs/50577742633) verified activation, PDF rotation, upgrade and removal under the isolated test identity. The Store packaging action uses disposable GitHub-hosted Windows runners. It upgrades from the published 0.6.0 executable to the current checkout. It signs both test copies with a temporary certificate, checks their signatures and tests installation, activation, PDF rotation, upgrade and removal. No signing key or signed development package is published.

## Reproduce the Store images

With Edge installed and dependencies restored, run `node store/capture.mjs <path-to-Paperkit-0.9.0.html> release/store-preview` to generate six 1920 × 1080 screenshots and icons in a preview directory. The script checks the SHA-256 of the HTML used for the listing. It uses synthetic documents and verifies a rotated two-page PDF offline. Compare the previews to [the uploaded images](screenshots). Omit the output directory to write directly into `store/`.

## Associate the Store identity

1. In [Partner Center](https://partner.microsoft.com/dashboard/apps-and-games/overview), select **New product**, choose the MSIX app option, check **PaperKit** and reserve the name if available. Skip this step for the existing product. Confirm any alternative name with the publisher.
2. Open **Product identity**. In a private file named `store/identity.local.json`, enter a JSON object with four string fields. Copy `Name` and `Publisher` from Package/Identity and `PublisherDisplayName` from Package/Properties. Use the reserved title for `DisplayName`. The current build expects **PaperKit**. Leave account credentials, signing material and Store IDs out of the file.
3. Run `./store/build.ps1 -LocalBuild -IdentityFile ./store/identity.local.json`. Check all three identity fields in the unpacked AppxManifest.xml against Partner Center. The expected output is `release/store/Paperkit-0.9.0.0-x64-Store.msix`. Microsoft signs the Store distribution. Keep the fourth version component zero and increase the package version for each update.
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
