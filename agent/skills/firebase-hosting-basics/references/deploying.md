# Deploying to Firebase Hosting

Use the installed or project-pinned CLI. Every preview, deployment and live promotion requires an explicit request for that action and destination. Verify the project, site, configured target and build output first. These examples assume a verified target mapping. Stop if the mapping is missing or ambiguous. Do not create a mapping or enable a service without separate authorization.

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

A preview request does not authorize promotion. Verify both site IDs, the source channel and the destination project. This replaces the destination's live release without rebuilding.

```bash
firebase hosting:clone <source-site-id>:<source-channel-id> <target-site-id>:live --project <target-project-id>
```
