---
'firstly': patch
---

security(feedback): `FeedbackController` only reads and acts on feedback issues (the configured repo, a milestone matching `title_filter`, a `labels_filters` / `create_label` label). `close`, `reOpen` and `addCommentOnIssue` re-read the issue server-side and ignore the caller's labels, number and title. Without `labels_filters`, `getIssues` now lists `create_label` issues only.
