# Use a fixed Capability Manifest name and bundled schemas

Each Capability root will contain one file named `capability.openbackpack.json`; the manifest's `name` field, rather than its folder or filename, identifies the Capability. Versioned JSON Schema files will ship locally with the installed OpenBackpack packages so validation does not depend on network access. The role-based `.openbackpack.json` suffix remains available for distinct future manifest types without introducing name-derived discovery.
