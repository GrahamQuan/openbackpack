# Select required schemas and resolve them locally

Every persisted `.openbackpack.json` document will require a `$schema` value that identifies one exact Schema Family and Schema Version, without a duplicate `schemaVersion` field. OpenBackpack installations will include the versioned schemas locally and resolve known Schema Identifiers through the bundled schema package without network access. Manifests remain portable identifiers rather than embedding machine-specific `node_modules` paths.
