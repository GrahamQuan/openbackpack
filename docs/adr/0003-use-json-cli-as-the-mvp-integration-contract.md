# Use a JSON CLI as the MVP integration contract

The MVP will expose one stable, non-interactive JSON CLI contract for Calling Agents. Codex, Claude Code, and other agents can invoke the same process interface without an agent-specific SDK, while human-readable output, MCP servers, and framework adapters can be added later as replaceable layers. This keeps the first integration portable and avoids coupling the core workflow to the Vercel AI SDK or any single agent runtime.
