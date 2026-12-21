# Project launcher and a shared agent

Status: in progress, all in one PR. Builds on draft PR #109 (`feat/claude-code-in-ui`,
Marcin Markowski), which already has the agent panel and the channel into a
Claude Code session.

Design: [Project launcher and shared agent](https://claude.ai/artifact/CqLzT1se2SWrU4kzHGQaia)
(four artboards: the projects menu, the open-project dialog, the agent joined to a
Claude Code session, the agent on its own).

## 1. Goals and scope

- **Launcher.** From the UI, open another project: pick a recent one, type a path or
  browse to it. Each project runs on a Noesis server of its own and opens in its own
  tab. A project that already has a running server (started by Claude Code, a
  terminal or the launcher) is reused, never started twice.
- **An agent with everything the backend can do.** One agent panel, with the tools
  Claude Code has through the plugin: changes, their documents, design docs, scans,
  the system model and dependencies, views, and the plugin's skills.
- **One conversation when Claude Code is already working.** When the server was
  started by an interactive Claude Code session, the panel joins that session
  instead of starting its own: what the user types in the UI goes into the same
  conversation, Claude's answers come back to the UI, and both see every change at
  once. When it cannot join, the panel works on its own.
- Not in scope: one server holding several projects; switching the project of a
  running Claude Code session; editing build files from the UI other than through
  the scanning setup (A4), and only after the user confirms.

## 2. What exists today

### On `main`

- One server = one root, fixed at start: `boot/workspace.ts` resolves it
  (`NOESIS_ROOT`, else the enclosing git checkout) and `boot/services.ts`
  `createServices(noesis)` builds every handler from it. There is no global state,
  so a second root is a second process.
- The server serves the UI only on a TTY or once MCP is serving (`main.ts`);
  started by the plugin it dies when Claude Code closes its stdin.
- MCP tools (`adapters/in/mcp/tools/*`): `list_changes`, `create_change`,
  `update_change`, `delete_change`, `create/get/update/list_document(s)_in_change`,
  `create/get/update/list_design_doc(s)_in_change`,
  `get_design_doc_dependencies_in_change`, `get_newest_system_model`,
  `get_newest_dependencies`, `scan_system_model`. Create and update tools take a
  working-file path in the session folder (`.noesis/sessions/<id>/`).
- The views agent (`adapters/out/agent/claude-code-view-agent.ts`, the panel in the
  views exploration) runs the user's `claude` through the Agent SDK with an
  in-process MCP server of view tools only (`app/views/view-desk.ts`: create, add,
  remove, undo, the confirmation past 500 elements), `settingSources: []`, no
  session kept, the last 20 messages pasted into the prompt.
- The plugin's SessionStart hook (`plugins/claude-code/hooks/check-scanner-settings.ts`)
  checks `.noesis/settings.json` and points Claude at the setup skills.

### In PR #109 (draft, last touched 2026-11-05, 252 commits behind `main`)

Its own plan is `docs/plans/claude-code-in-ui.md` on that branch. What it adds:

- **An agent port and transcript.** `app/agent/agent-host.ts` (`AgentHost`: send,
  answer, decide, interrupt, stop), `AgentTranscript` (entries: user, assistant,
  tool, question, permission, diagram, notes; status), and `/ui/agent` routes:
  `GET /`, `GET /events` (server-sent events of the transcript), `POST /messages`,
  `/answers`, `/decisions`, `/interrupt`, `/files`.
- **Embedded mode** (server started by a person): `ClaudeCodeAgentHost` runs one
  streaming SDK `query()` for the page's life, from the `claude` on `PATH`, with
  the plugin loaded (`plugins: [{ type: 'local', path }]`). Permissions and
  `AskUserQuestion` come to the page as cards. `tool-policy.ts`, a `PreToolUse`
  hook, keeps the session to Noesis's tools and its working files, whatever the
  user's own permission settings say. `agent-task.ts` adds the skill's invocation
  from where the page is (`/noesis:create-design-doc <change> 1`,
  `/noesis:update-design-doc …`).
- **Attached mode** (server started by Claude Code over stdio): `ChannelLink`
  keeps the MCP connection and sends `notifications/claude/channel`; the MCP
  server declares `experimental['claude/channel']` only in this mode;
  `reply_to_noesis_page` puts Claude's answer in the transcript
  (`AttachedAgentHost`). Unverified end to end, as its plan says.
- **The diagram by instruction.** On the system model page the agent answers with
  a `noesis-diagram` fenced plan (`add`, `addInside`, `addChain`, …) that the page
  applies to the exploration; a new skill `explore-system-model` and a
  `get_system_model_graph` tool feed it.
- **The panel** (`features/agent/`): a bar at the page's foot or a floating card,
  composer with file upload, question and permission cards, diagram cards.

What it does not do yet, and this plan adds:

- It never learns whether the channel was taken up: a connected session without
  the flag receives the notification and drops it, and the page counts it as
  delivered. Only a missing connection is reported.
- No fallback: in attached mode, without channels, the panel has nothing behind it.
- Attached mode never refreshes the page: the page re-reads `changes` when a
  _tool entry_ of the transcript settles, and the terminal session's tool calls
  are not in the transcript.
- The embedded session starts a second Noesis server through the plugin's
  `.mcp.json`, on the same root, and starts at boot whether or not the panel is
  ever used.
- The hint names `--dangerously-load-development-channels server:noesis`; a server
  that comes from a plugin is loaded as `plugin:noesis@<marketplace>` (_to verify_).
- A test merge with `main` conflicts in 16 files (`main.ts`, `boot/services.ts`,
  `boot/mcp.ts`, `mcp-server.ts`, `tool-names.ts`, `ui.routes.ts`,
  `exploration-view.tsx`, the shell layout, `bun.lock`, …), and its diagram plan
  overlaps the views agent that has since landed.

## 3. What joining a Claude Code session can rest on

Checked against the Claude Code docs on 2026-12-21. Anything marked _to verify_
is our reading, not documented behaviour.

- **Channels** are the only documented way to push a message into a running
  interactive session ([channels](https://code.claude.com/docs/en/channels.md),
  [reference](https://code.claude.com/docs/en/channels-reference.md)). An MCP
  server declares `capabilities.experimental['claude/channel']` and sends
  `notifications/claude/channel` with `content` and `meta`. Claude answers by
  calling a tool the server exposes. There is no acknowledgement.
- Channels are a **research preview**. Claude Code must be started with
  `--channels plugin:<name>@<marketplace>` for an allowlisted plugin; a plugin that
  is not on the allowlist needs `--dangerously-load-development-channels
  plugin:noesis@noesis`, or an admin's `allowedChannelPlugins`. Interactive
  sessions only (ignored with `-p` and the Agent SDK). claude.ai or Console key
  login, not Bedrock, Vertex or Foundry. Team and Enterprise must turn on
  `channelsEnabled`. The terminal shows the reply tool's call, not its text.
- **Session id:** every hook input carries `session_id` and `transcript_path`
  ([hooks](https://code.claude.com/docs/en/hooks.md)). No environment variable
  gives it to an MCP server.
- **Resume or fork** from the SDK is not a way in: two writers on one transcript
  lose messages, and a fork diverges at once
  ([sessions](https://code.claude.com/docs/en/sessions.md)).
- **Elicitation** is supported, but it asks the human in the terminal, not Claude.

So: joined mode is PR #109's channel, and it needs the user to start Claude Code
with the flag. Everything else falls back to the panel's own session.

## 4. Part A: the launcher

Nothing in PR #109 touches this; it is new.

### A1. Every server says where it runs

- On start, a server writes `~/.noesis/servers/<pid>.json`:
  `{ root, name, port, pid, startedBy: 'claude-code' | 'terminal' | 'launcher',
  claudeSession?: { id, transcriptPath }, joined: boolean, startedAt }`, and removes
  it on exit (`lifecycle.ts`). Readers drop files whose pid is gone.
- `~/.noesis/projects.json` keeps recent projects: `{ root, name, lastOpenedAt }`,
  the newest first, at most 20.
- Both live in a small backend module, `platform/files/machine-dir.ts` (the user's
  `~/.noesis`), next to `NoesisDir`.

### A2. A server for the UI alone

- New mode `NOESIS_MODE=ui`: no MCP over stdio, the UI served at once, the panel in
  embedded mode (B1), the server kept alive while a tab is open. Tabs hold an event
  stream (B4); with no stream for `IDLE_EXIT_MS` (30 minutes, a constant) the
  server exits.
- PR #109 picks the mode by `process.stdin.isTTY`. That becomes one function,
  `boot/mode.ts` → `'terminal' | 'claude-code' | 'ui'`, read by `main.ts` and
  `bootAgent`, so a launcher child (no TTY, no MCP) is not mistaken for one
  started by Claude Code.
- The launcher starts a child with `process.execPath` and the server's own entry
  (`main.js` in the plugin, `src/main.ts` in the repository), `NOESIS_ROOT=<path>`,
  `NOESIS_MODE=ui`, `PORT=0`, `NOESIS_OPEN_BROWSER=0`, detached, so closing the
  Claude Code session that started the first server does not kill it. It waits up
  to 10 s for the child's file in `~/.noesis/servers/` to learn the port.

### A3. Endpoints

- `GET /ui/projects`: recent projects with whether a server runs for each, its URL
  and `startedBy`.
- `POST /ui/projects/check { path }` → `{ name, gitCheckout, hasNoesis,
  scanning: 'ready' | 'missing' | 'invalid', stack: 'java' | 'dotnet' | null }`. The
  path must be absolute and a directory, and a git checkout or a folder that
  already has `.noesis/`. Scanning uses the same rules as the plugin hook: move that
  check into `app/scanners/scanner-setup.ts`, and have the hook and the endpoint
  both call it.
- `GET /ui/projects/folders?path=` → `{ path, parent, folders: [{ name, kind:
  'noesis' | 'git' | 'plain' }] }`: the folders inside one folder, for the picker.
  It starts at the user's home folder, lists folders only (no files, no hidden
  ones), never follows a link out of the folder, and stops at 200 entries. A
  browser cannot give the server a path itself: `showDirectoryPicker()` returns a
  handle with no path, so the picker has to be the server's.
- `POST /ui/projects/open { path, setUpScanning }` → `{ url }`: the running server
  for that root, or a new child (A2). Adds the project to the recent list.
- All are local only already (`localHostOnly`, `csrf`). The server starts nothing
  but its own entry, never a command from the request.

### A4. The UI

- The project name in the top bar becomes a menu (artboard _Projects menu_): recent
  projects with their state (this tab, Claude Code, running, not running), then
  **Open another project…**.
- The dialog (artboard _Open another project_) is a `ModalFrame` with a path field
  and a **Browse…** button that opens a folder list under it (`folders` above): a
  breadcrumb with Up, the folders of the current one, each marked Noesis (has a
  `.noesis`) or git (a checkout); clicking one fills the path. Below it, the result
  of `check` as it is typed (debounced), and the action button. A project not set
  up for scanning shows what is missing and a checkbox, on by default, **Set up
  scanning when it opens**; the button then reads **Open and set up**.
- Setting up on open: the new server's first tab sends the panel's first message
  itself, as a task like PR #109's design tasks: `/noesis:setup-java-scanner` or
  `/noesis:setup-dotnet-scanner` (from `check`'s `stack`, or asked when neither
  build is found). The skill's one human step is kept: the agent shows the build
  changes and asks once (a permission card, **Save the changes**) before writing
  them, then writes `.noesis/settings.json` and runs the first scan. Nothing in the
  user's build changes without that click. Unticked, the tab opens with the
  warning, and the agent offers the setup when asked.
- Opening calls `open` and `window.open(url)`. The current tab stays as it is.
- New wrappers, if needed, go in `shared/design-system/` with previews; the design
  is approved before building (`design-system` skill), then `/design-sync`.

## 5. Part B: one agent, every tool

PR #109's embedded mode is the agent; this part brings it up to date with `main`
and makes it the only one.

### B1. PR #109's agent becomes the one panel

- Keep from PR #109: `AgentHost`, `AgentTranscript`, the `/ui/agent` routes and
  event stream, `ClaudeCodeAgentHost` (streaming `query()` from the user's
  `claude`, plugin loaded, permission and question cards), `tool-policy.ts`,
  `agent-task.ts`, file upload, and the panel in `features/agent/`.
- The views agent on `main` folds into it: the views exploration opens the same
  panel with a view task, and `ClaudeCodeViewAgent`, `use-view-agent.ts` and the
  views' own `agent-panel.tsx` go. What the views agent added stays, as transcript
  entries and cards: the view acts with Undo, and the confirmation past 500
  elements (`asks_many` becomes a permission card, **Add 512 anyway**).
- The session starts at the first message, not at boot.

### B2. One tool surface, one server

- Serve the MCP server (`createMcpServer`) over Streamable HTTP as well as stdio,
  at `/internal/mcp` on the same local server, with a random per-process bearer
  token. The embedded session connects to it with
  `mcpServers: { noesis: { type: 'http', url, headers } }`, instead of the plugin's
  `.mcp.json` starting a second server on the same root. The session's skills
  still come from the plugin (_to verify_: that the plugin's MCP server can be left
  out while its skills load, e.g. with `strictMcpConfig`; if not, `tool-policy.ts`
  refuses the second server's tools and the session uses the HTTP one).
- The view tools (`ViewDesk`) move into the MCP server, so Claude Code in the
  terminal can make views too (D2), with the same 500-element refusal.
- `tool-policy.ts` gets the new tool names; its rules stay the source of what the
  session may do (B3).

### B3. What the session may touch

- PR #109's policy stands: Noesis's tools, the plugin's files, working files under
  `.noesis/sessions/`, the plugin's scripts, `git log|status|diff`, nothing else.
- A setup task (A4) widens it for that task only: the build files the skill names
  (`pom.xml`, `build.gradle(.kts)`, `settings.gradle(.kts)`, `*.csproj`,
  `Directory.Packages.props`), `.noesis/settings.json`, and `Bash` for a fixed list
  (`mvn`, `./mvnw`, `gradle`, `./gradlew`, `dotnet tool install|update`,
  `dotnet add package`, `dotnet build`). Build edits always ask, even when the
  user's auto mode would allow them.
- Deleting a change always asks.

### B4. The page follows every change

- Every write, by any client (the panel's session, the terminal's session, the UI
  itself), emits an event on `GET /ui/events`: `{ kind: 'changed', what: 'changes'
  | 'design-doc' | 'documents' | 'system-model' | 'views', ids }`. The UI
  invalidates the matching TanStack queries, so the lists, the open design doc and
  the exploration follow what Claude does without a reload.
- This replaces PR #109's rule of re-reading `changes` when a tool entry settles,
  which cannot see the terminal's calls. The events come from the handlers, so
  they hold in every mode.

### B5. The diagram plan or views (D8)

- PR #109 draws the exploration from a fenced plan; `main` draws views through
  view tools, with Undo and the 500 limit. Two ways for an agent to draw is one too
  many. Proposed: keep the view tools and drop the plan (`diagram-plan*`,
  `diagram-applier.tsx`, `explore-system-model`'s plan output); keep
  `get_system_model_graph`, which both need, so the agent reads a small model.

## 6. Part C: joining the Claude Code session

PR #109's attached mode is the channel; this part makes it safe to rely on.

### C1. Knowing the session

- The plugin's SessionStart hook writes `{ sessionId, transcriptPath }` to
  `.noesis/sessions/claude-<ppid>.json`, where `ppid` is the Claude Code process.
  The MCP server, a child of the same process, reads the file named for its own
  `process.ppid` (_to verify_ that hook and MCP server share that parent). With
  several sessions on one project, each finds its own.
- The server puts the session into its file in `~/.noesis/servers/` (A1), so the
  launcher's menu can say "Claude Code".

### C2. The channel (from PR #109)

- Keep `ChannelLink`, the capability, and `AttachedAgentHost`. Rename the reply
  tool to `reply_to_noesis_ui` only if D2 moves other UI-facing tools; otherwise
  keep `reply_to_noesis_page`.
- Fix the hint: the command to start Claude Code with the plugin's channel
  (`plugin:noesis@<marketplace>`, D4), with a Copy button (artboard _Agent on its
  own_).
- The terminal session's Noesis tool calls go into the transcript as tool entries
  marked "in the terminal": a wrapper round the MCP tool handlers in attached mode
  appends them as they start and end. The panel then shows cards for what the
  terminal does (artboard _Agent joined_), and B4 refreshes the page.

### C3. Joined or not

- When the first panel opens in a server started by Claude Code, the server sends
  one channel event asking Claude to call the reply tool with `ready`. A reply
  within 20 s (`JOIN_WAIT_MS`) means joined: the transcript's status says so, and
  the panel's header and placeholder say messages go to the terminal's session.
- No reply means not joined: the server swaps the attached host for an embedded
  one (B1) on the same transcript, and the panel shows the banner with the command
  to start Claude Code with channels. A later reply (the user restarted with the
  flag) swaps back. `AgentHost` already fits both; the swap is a small
  `JoiningAgentHost` that holds one or the other.
- Never resume or fork the terminal's session from the SDK (section 3).

### C4. The terminal's own words (optional, D5)

- The panel shows what reaches it: UI messages, Claude's replies to the UI, and
  tool cards. The terminal's own prompts and Claude's full answers there do not
  reach it. Reading `transcriptPath` would show them, but its format is not a
  public contract: only behind a Dev Tools flag, if at all.

## 7. Steps

All steps land in one PR (D9), one commit or more per step, in this order.

1. **Agent core from PR #109, rebased on `main`:** `app/agent/*`, `/ui/agent`
   routes, `ClaudeCodeAgentHost` started on first message, `tool-policy.ts`, the
   panel in `features/agent/`, mode by `boot/mode.ts`. Without the diagram plan.
2. **One panel:** the views agent folds into it (B1); view tools in the MCP server
   (B2, second bullet).
3. **Attached mode from PR #109** (C2), behind a Dev Tools flag until step 7.
4. **Change events** and query invalidation (B4).
5. **MCP over HTTP** for the embedded session, one server per root (B2).
6. **Server files and recent projects** (A1), `NOESIS_MODE=ui` and idle exit (A2),
   project endpoints and the shared scanning check (A3).
7. **Joining:** session detection (C1), the join check and the fallback swap (C3),
   terminal tool cards (C2); the flag goes.
8. **Launcher UI** (A4) with setup on open, after the design is approved;
   `/design-sync`.
9. Optional: the transcript reader behind a flag (C4).

Steps 1–2 give one full agent; 3–5 and 7 joining; 6 and 8 the launcher.

## 8. Decisions

Decided 2026-12-21.

- **D1. Child lifetime.** A launcher's child exits after 30 minutes without a tab.
- **D2. Views for Claude Code too.** The view tools move into the MCP server.
- **D3. What the agent may touch.** PR #109's policy, widened for a setup task only;
  build edits and deleting a change always ask.
- **D4. Turning channels on.** Joined mode ships now behind the development flag,
  documented; ask for the plugin to be allowlisted.
- **D5. The terminal transcript.** Left out.
- **D6. Login caveat.** The SDK session uses the user's Claude Code login. PR #109's
  plan reads Anthropic's terms as allowing it (the user's own unmodified `claude`,
  no tokens held); still to confirm before a release.
- **D7. Setting up scanning on open.** On by default, confirmed once before the
  build is changed.
- **D8. Diagram plan or views.** The view tools stay; PR #109's diagram plan goes.
- **D9. How PR #109 lands.** All steps in one PR: PR #109's branch is merged in
  with its commits, so Marcin keeps the authorship of his part, and #109 is closed
  with a link to the new PR once it lands.

## 9. Testing

- PR #109's tests come along: `agent-task`, `agent-transcript`, `agent.routes`,
  `attached-agent-host`, `tool-policy`, `agent-entry`, `agent-model`, and the fake
  agent host.
- Backend, new: server files (written, read, stale pid dropped), the check and
  folders endpoints, `open` reusing a running server, idle exit (fake clock), MCP
  over HTTP refusing a request without the token, change events from each handler,
  the join check (reply in time, no reply, a late reply swapping back) on an
  in-memory transport, terminal tool calls landing in the transcript, the setup
  task's widened policy and its refusals outside it.
- Frontend: render tests for the menu, the dialog's states, the joined and own
  panels; query invalidation on an event.
- By hand: Claude Code started with
  `--dangerously-load-development-channels plugin:noesis@noesis`, a message typed in
  the UI answered in the panel, a change made in the terminal appearing in the UI
  without a reload; the same without the flag falling back to the own session
  within 20 s. This is the end-to-end check PR #109 could not run.

## 10. Risks

- Channels may change or stay behind flags; joined mode is an addition on top of a
  panel that works without it.
- PR #109 is large and old; splitting it costs a rebase through 16 conflicting
  files, and its author's intent on the diagram plan may differ (D8, D9).
- Two servers on one root (one from Claude Code, one from the launcher) both write
  `.noesis/`. The launcher avoids starting a second one, and B2 removes the one the
  embedded session started, but a terminal user can still do it. JSON files are
  written whole, so the risk is a lost update, not a broken file.
- A detached child left running uses memory; idle exit and the menu's state keep it
  visible and bounded.
