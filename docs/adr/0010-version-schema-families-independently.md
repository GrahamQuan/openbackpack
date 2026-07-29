# Version Schema Families independently

Each kind of persisted OpenBackpack JSON document will have its own Schema Family and independent version sequence. The schema package may therefore ship `capability/v1`, `plan/v1`, and future families or versions together without forcing unrelated document formats to change in lockstep. Validators and generated types will consume the exact versioned JSON Schema for each document kind rather than a global schema version.
