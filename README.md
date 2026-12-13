
This guide explains how to fix the bug affecting the latest versions of Language Tool, as shown in the image below.\
\
<img width="390" height="405" alt="image" src="https://github.com/user-attachments/assets/946e0d66-4e8f-43ba-9aad-86ad7d3f149f" />\
&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&nbsp;&emsp;&emsp;↑↑↑
## Installation Guide

### Option 1: Install from Releases
1. Download the `.xpi` file from **Releases**.
2. Open `about:addons` in Firefox.
3. Click the gear icon, select **Install Add-on From File...**, and choose the downloaded `.xpi`.

### Option 2: Sign via Mozilla Add-ons
1. Download the whole project as an archive (`.zip`).
2. Go to [Mozilla Add-ons Distribution](https://addons.mozilla.org/en-US/developers/addon/submit/distribution).
3. Select **On Your Own**, upload the archive, and download the signed file from your account after confirmation.

---

## Without Installation

1. Go to `about:debugging#/runtime/this-firefox`.
2. Click **Inspect** for the original extension owned by you from [here](https://addons.mozilla.org/en-US/firefox/addon/languagetool/).
3. Open the **Console** tab and paste the command below to fix it to the original 14 days (if the program gave you 30 days by accident):

```js
chrome.storage.local.set({allowRemoteCheck:true, isTrialSupportedInCountry:true, trialStartedAt: Date.now() - (14 * 86400000) + (14 * 86400000)})
```
