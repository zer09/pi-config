---
name: directus-browser
description: "Inspect or manage Directus Studio through the user-authorized Pi Browser Harness. Use for Directus tasks in the browser."
---

# Directus Browser

Use `pi-browser-harness` as a browser-operated Directus Studio driver. This skill supplies the Directus Studio mental model; the browser snapshot supplies the exact current UI.

For schema, permissions, flows, API/script use, or uncertain navigation, read `references/directus-studio.md` first, then the specific referenced file (`data-model.md`, `schema-api-mutations.md`, `access-control.md`, `flows.md`, `api-browser-probes.md`, or `security.md`).

## Browser consent boundary

Before the operating loop, load and apply [$pi-browser-harness](../pi-browser-harness/SKILL.md), including its Required User Setup Gate for every task. Stop until the user starts a supported browser, enables debugging if needed, runs `/browser-setup`, and explicitly confirms completion. Do not call `browser_setup` or probe browser/daemon/socket/tabs/page state before confirmation; repeat the gate after disconnect.

Directus inherits Browser Harness consent, the chosen profile/account, and all login and safety rules. Apply this boundary to navigation, same-origin GET probes, and scripts as well as UI actions.

## Operating loop

1. Open the Directus URL. If unknown, ask for it.
2. If login is required, follow [Login by environment](../pi-browser-harness/SKILL.md#login-by-environment) for the Directus instance and its sign-in service.
3. Use `browser_snapshot` first for page structure and interaction refs. Prefer `[eN]` refs; use fresh snapshot coordinates only as a fallback.
4. Navigate by visible labels and Directus concepts. Refresh the snapshot after navigation, major re-renders, or stale refs.
5. Use `browser_execute_js` for precise DOM/form/table reads. Prefer Directus field data attributes when present: `data-collection`, `data-field`, `data-primary-key`.
6. After a save or a failed action, inspect `browser_network_requests`; use `browser_console` only when the UI appears broken. A timeout leaves the mutation outcome unverified; inspect before any authorized safe retry.
7. Verify changes via saved UI state, network response, or a fresh read.
8. Use screenshots only for visual/layout confirmation.

## Directus task routing

- Content/item work -> **Content** module -> collection -> item page.
- File/assets work -> **Files** module; file metadata lives in `directus_files`; assets are served from `/assets/<file-id>`.
- Collection/field/relationship work -> ask whether to use **Studio UI** or **authenticated API** first; UI route is **Settings -> Data Model**, API route requires `references/schema-api-mutations.md`.
- User/token work -> **User Directory** / `directus_users`.
- Permission work -> **Settings -> Access Control / Roles / Policies**.
- Automation work -> **Flows**; treat flows as high-risk because they can run arbitrary/elevated operations.
- AI/MCP settings -> **Settings -> AI -> Model Context Protocol** when available.

## Directus vocabulary

- Collection = database table/content type.
- Item = row/record in a collection.
- Field = database column plus Directus metadata.
- Interface = Studio input/editing control for a field.
- Display = Studio rendering for a field value.
- Relationship types: M2O, O2M, M2M, M2A, Translations.
- Policy = composable set of permissions assigned to users/roles.
- Permission = collection + action rule (`create`, `read`, `update`, `delete`, `share`) with optional item/field rules, validation, and presets.

## API and script policy

Default to UI-first operation for mutations.

After Browser Harness confirmation, allowed for read-only tasks:

- Small `browser_execute_js` snippets for DOM reads.
- Same-origin, logged-in, read-only Directus `GET` requests from the browser context using `credentials: "include"`.

Example read:

```js
return await (async () => {
  const response = await fetch('/collections', { credentials: 'include' });
  return {
    ok: response.ok,
    status: response.status,
    body: await response.json().catch(() => null),
  };
})();
```

Useful read endpoints: `/server/info`, `/users/me`, `/permissions/me`, `/collections`, `/fields`, `/relations`, `/items/{collection}?limit=10`, `/files`, `/flows`, `/roles`, `/policies`, `/permissions`.

Do not by default:

- Extract tokens from cookies, localStorage, or sessionStorage.
- Ask the user for static tokens unless they explicitly choose token/API access.
- Perform API writes (`POST`, `PATCH`, `DELETE`).
- Use `browser_run_script` for mutations or bulk changes.

Use `browser_run_script` only for repetitive/bulk workflows, preferably read-only. For any API write or script mutation, require explicit user authorization for the endpoint/action and payload shape.

For any schema update, ask whether to use Studio UI or authenticated API unless the user already specified the method. If API is chosen, read `references/schema-api-mutations.md`, inspect the live `/server/specs/oas`, and keep writes idempotent/additive by default.

## Safety rules

- Default to read-only unless the user clearly asks for a change.
- Never delete items, files, fields, collections, relations, users, roles, policies, permissions, or flows unless explicitly asked for that deletion.
- Before schema, permission, or flow changes, state the intended change and get confirmation unless the user already gave an exact, unambiguous instruction.
- Treat collection names, primary key strategy, field keys, and field types as effectively irreversible/immutable after creation; confirm them before creating.
- Treat Public role permissions as dangerous: enabling public read can expose data to unauthenticated users.
- Do not save, commit, paste, or expose Directus passwords/tokens.

## Maintenance

Follow the [Directus update process](../../../docs/skills/directus-browser-update-process.md). Preserve inherited Browser Harness consent, UI-first mutation gates, and read-only API defaults.
