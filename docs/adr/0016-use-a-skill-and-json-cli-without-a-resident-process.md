# Use a Skill and JSON CLI without a resident process

The MVP will use a Skill to teach Calling Agents when and how to invoke the non-interactive JSON CLI. Each OpenBackpack command will start on demand, read or update local state, return structured JSON, and exit; no daemon or continuously running service is required. MCP, AI SDK, and other native tool integrations remain optional future Adapters over the same core contract.
