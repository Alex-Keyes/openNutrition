# AI meal photos with your Claude subscription

If you already pay for Claude Pro or Max, openNutrition can read meal photos and nutrition labels with it
instead of a local Ollama model or a metered API key. It is the same photo flow as with
[Ollama](ai-ollama.md): the model only says what it sees, you confirm everything, nutrients come from the
catalogue.

**Personal use only.** A Claude subscription belongs to one person. openNutrition binds the token to the
first account that uses it, and every other account on the server gets a polite "not for you" instead of
quietly spending your plan. If several people use your server, give them Ollama or an API key
("Online service" with Anthropic's endpoint) instead.

## What you need

1. **The `app-claude` image.** The default image does not carry the Claude runtime. Build the opt-in target:

   ```bash
   APP_TARGET=app-claude docker compose up -d --build
   # or: docker build --target app-claude -t opennutrition:claude .
   ```

   Cost: about **+250 MB** of image (the Claude Agent SDK plus its native Claude Code runtime for your
   platform, linux x64 or arm64). Each running analysis starts one runtime process for the length of the
   request; plan on roughly **200 to 300 MB of RAM** while it runs, nothing when idle.
   Outside Docker, `npm install` already brings the SDK along (it is a dev dependency).

2. **A token from `claude setup-token`.** On any computer with [Claude Code](https://claude.com/claude-code)
   installed and signed in to your Pro or Max account:

   ```bash
   claude setup-token
   ```

   It opens the browser, asks you to confirm and prints a long-lived token starting with `sk-ant-oat01-`.
   That token is your subscription, so treat it like a password.

## Switch it on

Settings, Photos, **Set up photo analysis**:

1. Pick **Claude**.
2. Paste the token, optionally note whose plan it is ("Duarte's Max"), pick a model.
3. **Save and test.** The test is one real round trip with a text-only message, no photo and no user data.

The token field is write-only. After saving, the page only ever shows "Connected, added on …" and your label.
**Disconnect Claude** deletes the token and the binding; pasting a new token starts the binding over.

Then switch on "Send meal photos to the AI provider" in Settings, Photos for your own account. Photos go to
Anthropic, so this provider always counts as third party and asks first, just like any online service.

### Model

`sonnet` (default) follows the current Sonnet, which is the sweet spot for food photos. `opus` is slower and
uses your limits faster; `haiku` is quick and a bit less careful with mixed plates. A full model id such as
`claude-sonnet-5` works too. Environment default: `CLAUDE_MODEL`.

### Usage limits

Every photo and every label counts against your plan's normal usage limits, the same ones Claude Code and the
Claude apps share. A meal photo is one short request, so a day of logging uses far less than a coding session. When the plan is at its limit, the photo screen says so and you can add the food by search until it
resets.

## How it is kept safe

- **The token never leaves the server.** It is stored in `DATA_DIR/claude-token.json` (`/data` in the image)
  with mode 0600, not in the database. No API response contains it, not even its last digits, and errors from
  the runtime are scrubbed of anything token-shaped before they are stored or shown. It is never logged.
- **The runtime can only look.** It runs through the Claude Agent SDK as a separate process with no tools
  (`tools: []`: no file access, no shell, no web), no settings, skills or MCP servers from the host, one turn
  and no saved transcript. These options are asserted by value in `tests/unit/ai-claude.test.ts`.
- **A clean environment.** The child process gets an environment built from nothing: the token, `PATH` and a
  throwaway home directory that is deleted after the request. It does not inherit `DATABASE_URL` or anything
  else the server knows. In the image it runs as the same unprivileged `app` user as the server, never root.
- **Time limits.** `AI_TIMEOUT_MS` (default 2 minutes) applies; discarding an analysis or a timeout stops the
  runtime.
- **Backups.** The token file sits in the `/data` volume next to kept photos. If you back that volume up,
  the archive contains your token: keep it private, or disconnect and reconnect after restoring elsewhere.

## Troubleshooting

| Message | What to do |
| --- | --- |
| "The Claude runtime is not installed in this image" | You run the default image; build `app-claude` (above). |
| "Claude did not accept the token" | The token was revoked or mistyped. Run `claude setup-token` again and paste the new one. |
| "The Claude subscription is at its usage limit for now" | Wait for the limit to reset, or use search meanwhile. |
| Another account sees "runs on someone else's Claude plan" | Working as intended. Disconnect and reconnect to bind the token to a different account. |
