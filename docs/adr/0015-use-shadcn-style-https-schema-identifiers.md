# Use shadcn-style HTTPS Schema Identifiers

Persisted OpenBackpack documents will use required HTTPS `$schema` values, following the portable convention used by shadcn manifests. OpenBackpack will still bundle known schemas locally and resolve those identifiers without requiring a network request. The public identifier remains stable across machines while local validation remains available offline.
