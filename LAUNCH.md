# Meet Bug Blackbox: a little flight recorder for website bugs
# Bug 黑匣子：给网页 Bug 装上一个飞行记录仪

There's a familiar moment: something on a website breaks, but by the time you open developer tools the error has vanished. A screenshot says what you saw, not how you got there. Reproducing the issue becomes a guessing game.

**Bug Blackbox** is a small experiment in making that handoff less painful. Start recording, reproduce the problem, stop, and get a timestamped Markdown report that can be reviewed and pasted into a GitHub issue or shared with a developer or AI coding assistant.

It records structural click targets, field-change signals (not typed values), same-origin navigation, uncaught JavaScript errors, rejected promises, and console errors. It works locally in a browser session. There is no account, backend, analytics, or all-sites permission request.

This is deliberately an early developer preview: automated logic and mocked-worker tests pass, but broader real-world browser testing is still needed. It does not capture network bodies, screenshots, iframe events, or the earliest errors during reload.

## We'd love your feedback

1. Download the repository and load it as an unpacked extension in Chrome or Edge.
2. Try it on a non-sensitive page, reproduce an issue and export a report.
3. Open a GitHub issue with what worked, what failed, and what feature would make you use this again.

Please review the report before posting. Error strings and URL paths can still contain private information. Never share secrets.

---

我们希望把“我这里出 Bug 了，怎么复现不知道”变成一份别人看得懂、可以照着操作的报告。

第一版只做三件事：主动开始录制、记录操作与报错、导出可编辑的 Markdown。它不会记录输入值或网页正文，不需要后端服务。希望前端开发、测试和独立开发者都可以试一下，再告诉我们最有价值的下一步是什么：可选截图、网络失败摘要，还是更精确的复现步骤？

欢迎在 Issues 留下真实的试用体验；请先检查并脱敏报告。
