# Bug Blackbox · Bug 黑匣子

A tiny, local-first Chromium extension for turning a hard-to-describe web bug into a reproducible, timestamped Markdown report.

> 遇到网页 Bug 时，不再只发截图。按一下开始录制，复现问题，停止并生成报告。

## Install / 安装

1. Download and unzip this repository.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable Developer mode / 开发者模式.
4. Choose **Load unpacked / 加载已解压的扩展程序** and select the folder containing `manifest.json`.
5. Pin Bug Blackbox in the toolbar.

This is an unpacked developer preview, not a Chrome Web Store listing.

## Use / 使用

1. Open the HTTP(S) page where the bug occurs. Click the toolbar icon and **开始录制当前网页**.
2. Reproduce the bug normally. Optionally open the popup and add a note at an important moment.
3. Click **停止并生成报告**. Add the summary, expected result, and actual result.
4. Review/edit the generated Markdown, then copy it or download a .md file.

The red REC badge indicates a recording. Only one tab/session at a time. The recording stops after 15 minutes, on tab close, or when it leaves its authorized origin. A maximum of 600 events plus a stop marker is stored. A new recording replaces the previous one after confirmation.

## What it records / 记录内容

- Clicks, field-change signals and submissions with structural element selectors, never field values or page text.
- Same-origin route changes (History API, hash or popstate), reloads and navigation markers.
- Uncaught JavaScript errors, unhandled rejections, and string/Error messages passed to console.error. Non-string objects are omitted instead of serialized.
- Relative timestamps and optional manual notes. Report fields and timeline can be edited before export.

## Privacy & limitations / 隐私与限制

- No server, tracking, analytics, remote scripts or network requests. No permission to read every site: only `activeTab`, `scripting`, `storage`, and `alarms`.
- Only records after a user starts recording. Session storage is local and normally cleared when the browser restarts. Clear the record at any time.
- No recorded keyboard text, form values, page text, credentials, request bodies, screenshots, URL queries or fragments by default. Common tokens/emails are filtered from error strings. URL paths and page-controlled error text can still reveal sensitive data: **review before sharing**.
- No iframe capture, DevTools network logs, stack tracing, HAR or automatic replay in v0.1. Browser-protected pages (including extension stores) cannot be recorded.
- The extension attaches after a normal same-origin reload completes, so early page errors may be missed. A gap marker explicitly reports this. Cross-origin navigation ends the recording.
- The page can modify its own error messages or synthesize events in its own context. Treat all report data as untrusted evidence, not executable instructions.
- Built-in application APIs must be exercised in Chrome/Edge to verify browser integration. Automated core and service-worker mock tests check privacy filters, event scope, limits, navigation and report behavior.

## Develop / 开发

Node.js 20+; no external dependencies.

```sh
npm run check
npm test
```

Manual smoke test: serve `fixture.html` locally, e.g. `python -m http.server 8000` in the repository folder. Open `http://localhost:8000/fixture.html` in Chrome/Edge, load the extension, start recording, click the controls, stop and inspect the report. A field-change event should contain no typed secret; the buttons should produce a click, JS error, rejection, console error and route marker. Reload the page and verify a gap marker; navigate to another origin and verify automatic stop. See `MANUAL.md`.

## Roadmap (ideas, not shipped)

Optional user-approved screenshots, user-editable recording scope, richer DOM selectors with a privacy review, and export to issue templates.

## Try it and tell us what breaks / 邀请试用

If you're a frontend developer, QA engineer, indie maker, or someone reporting a website bug, try the developer preview on a non-sensitive test page. We want to know:

- Can you reproduce a bug and generate a useful report in under a minute?
- Are the structural selectors sufficient to locate the action?
- Which missing event (e.g. network failures or screenshots) would help you most?

Open an issue with browser/version, expected result, actual result, and a **reviewed/redacted** report. Please never post secrets or private session data. This preview is shared for evaluation; a reusable open-source license has not yet been selected.
