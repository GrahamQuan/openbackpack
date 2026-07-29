# Changesets

Create a changeset for every consumer-visible change to a published package:

```sh
pnpm changeset
```

Select the affected packages, choose the semantic version bump, and describe the user-visible change. Documentation,
tests, CI, and internal refactors that do not change a published package may omit a changeset.

The three public packages are kept in a fixed group and release with the same version.
