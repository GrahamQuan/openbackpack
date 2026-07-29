# Role-Guided Capability Contextualization

Status: Draft

This document explores a possible post-MVP feature. It is not a settled domain definition, implementation specification, or architectural decision.

## Problem

An external Skill, such as one obtained from a public GitHub repository, rarely fits a target project perfectly. Copying it directly may preserve instructions that are irrelevant, omit project-specific requirements, or conflict with the target project's conventions and constraints.

OpenBackpack needs a reviewable contextualization step between acquiring general-purpose Capability Content and projecting useful content into a target project. This step may select, remove, rewrite, supplement, constrain, and validate content so that it serves the project as closely as possible without silently discarding provenance or user control.

## Hypothesis

A reusable Role Profile can guide a Calling Agent as it contextualizes a Capability for a project.

The proposed transformation has three primary inputs:

1. **Source Capability**: the reusable content and its provenance.
2. **Role Profile**: the responsibilities, priorities, and working perspective that should shape the result.
3. **Project Context**: the target project's technologies, conventions, policies, and constraints.

Conceptually:

```text
Source Capability + Role Profile + Project Context
                         |
                         v
                 Contextualization
                         |
                         v
              Project-specific Candidate
```

A Role Profile alone is insufficient. For example, a software engineer working in a React application and a software engineer working in a Rust service may share responsibilities while requiring substantially different project-specific instructions.

## Provisional Terms

These terms are intentionally provisional and must not yet be treated as additions to the canonical glossary.

### Role Profile

Human-owned, reusable content describing a set of responsibilities, priorities, and working perspectives that guides a Calling Agent during contextualization.

A Role Profile is not:

- an RBAC role or authorization boundary;
- merely a job title or label;
- a Project Context;
- a generated Skill;
- a personal task, habit, or life-role management record.

### Project Context

Information about the target project's purpose, technologies, conventions, workflows, policies, and constraints that may affect whether and how Capability Content should be used.

### Contextualization

The reviewable process of analyzing the gap between source content and a target project, then preparing content that better fits the selected Role Profile and Project Context.

Contextualization may:

- select relevant content;
- remove irrelevant or conflicting content;
- rewrite overly general instructions;
- add missing project-specific guidance;
- incorporate explicit constraints;
- validate the proposed result;
- explain the reasons for each material change.

## Relationship to Existing Terms

### Calling Agent

The Calling Agent interprets the Source Capability, Role Profile, Project Context, change evidence, and constraints. It prepares the proposed content for user review. OpenBackpack does not silently make semantic content decisions on the user's behalf.

### Candidate

The output of contextualization may be prepared as complete Candidate content. The Candidate remains subject to validation and user review before it becomes an immutable Capability Version.

If project-specific content requires an independent lifecycle, it should not become an independently versioned child inside another Capability. It may need to become a separate Capability, consistent with the existing atomic versioning model.

### Plan and Apply

Contextualization does not bypass the existing mutation workflow. OpenBackpack should present the proposed state change and its preconditions through a Plan, then Apply it only after user approval while those preconditions still hold.

### Adapter

The current glossary defines an Adapter as rules that select and transform content for a specific Agent target. This overlaps with the proposed contextualization feature and requires a deliberate boundary.

The working distinction in this draft is:

- **Contextualization** handles semantic fitness for a Role Profile and Project Context.
- **Adapter** handles projection into a particular Agent target and scope.

For example, contextualization determines how a pull-request review Skill should change for a security reviewer in a private company repository. An Adapter determines how the approved Capability Version is represented and installed for Codex at project scope.

This distinction is not yet a canonical decision.

## Candidate Pipeline

```text
External Source
    -> Import Source Capability
    -> Analyze Role and Project Fit
    -> Propose Semantic Transformations
    -> Validate Complete Candidate
    -> Review Plan with the User
    -> Apply Approved Capability Version
    -> Project through an Agent Adapter
    -> Monitor Upstream and Local Changes
```

The pipeline should preserve enough evidence to answer:

- What came from the external source?
- What changed during contextualization?
- Which Role Profile and Project Context influenced the change?
- Why was each material change proposed?
- What did the user approve?
- What should happen when the source, role, or project context changes later?

## Example

Assume the source is a general-purpose pull-request review Skill.

With a **Software Engineer** Role Profile, contextualization may emphasize correctness, tests, types, and maintainability.

With a **Team Lead** Role Profile, it may emphasize architectural impact, scope control, delivery risk, and team coordination.

With a **Security Reviewer** Role Profile, it may emphasize secrets, permissions, dependencies, data exposure, and threat boundaries.

The Project Context further changes the result:

- A private company repository may require internal CI, approval, confidentiality, and compliance rules.
- A public MIT repository may require license compatibility, contributor-facing documentation, portability, and protection against publishing private information.

The same Source Capability and Role Profile may therefore produce different proposed content for different projects.

## V1.5 Candidate Scope

A narrow V1.5 experiment could validate whether OpenBackpack can:

1. represent or reference one reusable Role Profile;
2. collect explicit Project Context;
3. let a Calling Agent analyze mismatches with a Source Capability;
4. prepare a complete, explainable Candidate;
5. show the proposed differences for user approval;
6. retain provenance and the inputs used for contextualization;
7. revisit the proposal when the source, role, or project context changes.

## Non-Goals

This feature does not initially attempt to provide:

- organization or team membership management;
- RBAC, authentication, or authorization;
- personal daily, weekly, or monthly planning;
- habit, journal, calendar, or time tracking;
- performance evaluation;
- automatic unreviewed rewriting or installation;
- a general-purpose content merge engine inside OpenBackpack core.

## Open Questions

1. Is **Role Profile** the right canonical term, or is a broader term such as **Context Profile** or **Transformation Profile** more accurate?
2. Is a Role Profile an Artifact kind inside a Capability, a separate Capability, or metadata referenced by the contextualization workflow?
3. Is Project Context reusable and versioned, or captured as evidence for each proposal?
4. Does contextualization always create a new Capability Version, or can some transformations exist only as a projection?
5. Where is the exact boundary between semantic contextualization and Adapter transformation?
6. Can multiple Role Profiles participate in one transformation? If so, how are conflicting priorities resolved?
7. What evidence is required to reproduce or audit an agent-generated Candidate?
8. How are local project refinements preserved when an upstream source changes?

## Validation Criterion

The feature is valuable if one external Skill can be safely adapted for materially different roles and projects, reviewed by the user, and kept current through later source and context changes without degenerating into blind copying or destructive overwriting.
