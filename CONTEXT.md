# OpenBackpack

OpenBackpack gives people durable ownership and control of reusable capabilities across AI agents and projects.

## Language

**Capability**:
A human-owned collection of reusable content that is versioned as one atomic unit and may contain Skills and future content types.
_Avoid_: Skill, package

**Capability Manifest**:
The portable `capability.openbackpack.json` file created with a Capability and versioned with it to declare its identity, version, and content structure.
_Avoid_: Config, openbackpack.json, name-derived manifest

**Artifact**:
A content unit within a Capability identified by its kind and relative path.
_Avoid_: Capability, installed file

**Schema Family**:
The independently versioned validation contract for one kind of persisted OpenBackpack JSON document.
_Avoid_: Global schema version, Capability Version

**Schema Version**:
A version within one Schema Family that identifies the exact structure and validation rules for that document kind.
_Avoid_: Capability Version, application version

**Schema Identifier**:
The required `$schema` value that selects one exact Schema Family and Schema Version for a persisted document.
_Avoid_: Relative node_modules path, schemaVersion field

**Skill**:
Agent-consumable instruction content contained in or projected from a Capability.
_Avoid_: Capability

**Sync Loop**:
The recurring process of detecting a source change, reviewing its effects, and safely bringing selected projections up to date.
_Avoid_: One-time install, file copy

**Calling Agent**:
An AI agent through which a person inspects and operates OpenBackpack.
_Avoid_: User, agent runtime

**Capability Version**:
An immutable semantic identifier assigned to a capability release. The Calling Agent selects it from change evidence; OpenBackpack validates and stores it.
_Avoid_: Schema version, content hash

**Candidate**:
Complete Capability Content prepared by a Calling Agent and proposed as the next Capability Version.
_Avoid_: Patch, automatic merge

**Content Reference**:
A local file or directory path through which a Calling Agent reads Capability Content on demand.
_Avoid_: Embedded content, encoded payload

**Adapter**:
Rules that select and transform the content from one Capability Version for a specific Agent target.
_Avoid_: Capability, target

**Capability Content**:
Human-owned text, notes, instructions, and related files carried by a Capability. It is durable user data, not disposable generated output.
_Avoid_: Cache, temporary output

**Plan**:
An immutable, read-only preview of a proposed state change and the exact state on which that change depends.
_Avoid_: Dry run, suggestion

**Apply**:
The execution of a user-approved Plan while all of its recorded preconditions still hold.
_Avoid_: Force, implicit write

**Delete Skill**:
Calling Agent instructions dedicated to explaining a deletion, obtaining explicit user approval, and invoking the corresponding Plan and Apply workflow. It guides normal agent behavior but does not sandbox direct filesystem access.
_Avoid_: Authorization boundary, sandbox

**Delete**:
Removal of content from the active OpenBackpack state after explicit user approval. Recovery mechanics remain internal and are not exposed as separate deletion modes.
_Avoid_: Soft delete, hard delete, purge

**Recovery History**:
Best-effort local Git history of OpenBackpack information, retained for lightweight inspection and restoration.
_Avoid_: Backup, transaction log
