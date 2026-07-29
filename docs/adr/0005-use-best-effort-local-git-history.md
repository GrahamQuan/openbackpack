# Use best-effort local Git history

OpenBackpack will keep its managed information in a local Git repository and create simple periodic commits for inspection and lightweight restoration. It will not require per-Apply checkpoints, configure a remote, or claim transactional recovery; users may configure their own remote when they want off-device backup. Deletion guidance will live in the root AGENTS.md and a dedicated Delete Skill, with the explicit limitation that these are advisory controls rather than a filesystem sandbox.
