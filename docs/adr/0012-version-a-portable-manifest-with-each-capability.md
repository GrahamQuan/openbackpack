# Version a portable Manifest with each Capability

Every Capability will carry one `capability.openbackpack.json` at its root, created when the Capability is created and versioned atomically with its content. Calling Agents will generate or update the Manifest for a Candidate, and OpenBackpack will validate it rather than silently infer missing identity or release information. Machine-local source paths, projection state, and store bookkeeping remain outside the portable Manifest.
