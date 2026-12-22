---
'firstly': patch
---

security(feedback): `FeedbackController` only reads and acts on issues of the configured repo and feedback milestones. `close`, `reOpen` and `addCommentOnIssue` re-read the issue server-side and ignore the caller's labels, number and title.
