# Deploying to Firebase Hosting

Use the installed or project-pinned CLI. Every preview, deployment and live promotion requires an explicit request for that action and destination. Verify the project, site, configured target and build output first. These examples assume a verified target mapping. Stop if the mapping is missing or ambiguous. Do not create a mapping without separate authorization.

Before a preview, deployment (even `--dry-run`) or clone, independently verify that `firebasehosting.googleapis.com` is enabled on each affected project or obtain explicit permission to enable it. The CLI can enable it silently. Check function rewrites for `pinTag`: the CLI can add those functions to a Hosting-only deployment. Stop unless the user has authorized deploying those functions too.

## Standard Deployment

Scope the deployment to the authorized target. Bare `--only hosting` can deploy multiple sites.

```bash
firebase deploy --project <project-id> --only hosting:<target>
```

## Preview Channels

A preview publishes content to a temporary URL. It is not local validation. Keep Firebase Auth domains unchanged unless the user specifically requests a domain change. Use the target name without the `hosting:` prefix for this command.

```bash
firebase hosting:channel:deploy <channel-id> --project <project-id> --only <target> --no-authorized-domains
```

New channels expire after seven days by default. If requested, specify the lifetime with `--expires 1d` for one day.

## Cloning to Live

A preview request does not authorize promotion. Verify both projects, both site IDs and the source channel. Specify each project explicitly because the CLI can check and enable the API on both. This replaces the destination's live release without rebuilding.

```bash
firebase hosting:clone <source-project-id>:<source-site-id>:<source-channel-id> <target-project-id>:<target-site-id>:live
```
