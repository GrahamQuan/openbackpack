# Changesets

Create a changeset for every consumer-visible change to a published package:

```sh
pnpm changeset
```

Select the affected packages, choose the semantic version bump, and describe the user-visible change. Documentation,
tests, CI, and internal refactors that do not change a published package may omit a changeset.

The three public packages are kept in a fixed group and release with the same version.

## Manual Version PR

GitHub Actions is intentionally not allowed to create or approve pull requests. A maintainer prepares each Version PR:

```sh
git switch main
git pull --ff-only origin main
git switch -c release/version-packages
pnpm version-packages
pnpm check
git add .changeset package.json pnpm-lock.yaml packages
git commit -m "chore: release packages"
git push -u origin release/version-packages
```

Open a pull request, review the generated versions and changelogs, and merge it with rebase. Only after that Version PR
is merged should `NPM_RELEASE_ENABLED` be set to `true` and the Release workflow dispatched. Restore the variable to
`false` after registry verification.
