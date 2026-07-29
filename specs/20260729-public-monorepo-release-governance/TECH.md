# OpenBackpack public monorepo GitHub、Git main 与 npm 发布治理

## 状态

- 类型：Proposed technical specification
- 日期：2026-07-29
- 目标仓库：`GrahamQuan/openbackpack`
- 默认分支：`main`
- GitHub 可见性：Public
- npm 可见性：Public
- 文档集：Tech-only；本次工作不改变 OpenBackpack 的用户行为，不需要独立 `PRODUCT.md`

## 摘要

OpenBackpack 将建立一条可强制执行、可审计且不依赖长期 npm 发布 Token 的 public monorepo 交付链：

```text
Feature branch
      │
      ▼
Feature PR
  ├─ CODEOWNERS / maintainer review
  ├─ required CI
  ├─ required Changeset（公开包行为变化时）
  └─ rebase merge
      │
      ▼
protected main
      │
      ▼
Changesets Version PR
  ├─ version / CHANGELOG review
  ├─ required CI
  └─ rebase merge（发布授权）
      │
      ▼
protected npm Environment approval（最终部署授权）
      │
      ▼
GitHub OIDC Trusted Publishing
      │
      ├─ public npm packages
      ├─ immutable Git tags / GitHub Releases
      └─ automatic npm provenance
```

GitHub Ruleset 是 `main` 的服务器端权限边界；Husky 和本地 Git 配置只提供快速反馈。日常发布使用 npm
Trusted Publisher 和 GitHub OIDC，不向发布命令提供 `NPM_TOKEN` 或 `NODE_AUTH_TOKEN`。

## 来源方案与有意差异

本设计继承 `flaq_root` 已验证的以下模式：

- Feature PR 与 Version PR 分离，代码合并不等于 npm 发布；
- Changesets 维护版本、CHANGELOG、Git tags 和 GitHub Releases；
- frozen lockfile、完整检查、pack 内容检查和发布前重建；
- `main` 是唯一正式发布源码；
- `NPM_RELEASE_ENABLED` 是 fail-closed 发布窗口；
- OIDC Trusted Publishing 取代长期写 Token；
- 已发布版本不可覆盖，失败时回退消费者并 fix forward。

本设计不复制 `flaq_root` 的这些项目特例：

- 不复制 GitHub Free private repository 的人工 `main` 门禁；OpenBackpack 是 public repository，可以使用服务器端
  Ruleset 和 protected Environment。
- 不复制 patch-only Changeset 限制；OpenBackpack 使用正常 semver。
- 不复制 `flaq_root` 文档中互相冲突的 `Rebase and merge` / `Squash and merge` 约定；OpenBackpack 统一使用
  `Rebase and merge`，使 PR 合并与本地同步都保持线性历史。
- 不把本地 Hook 当成安全控制。

OpenBackpack 的三个 publishable packages 当前都为 `0.1.0`，并且 `openbackpack` 和
`@openbackpack/ai` 都依赖 `@openbackpack/core`。第一阶段将三者放入一个 Changesets fixed group，使 CLI、AI
adapter 和 core 以同一版本发布。fixed group 是基于当前包关系作出的仓库特定决定，不是通用 monorepo 默认值。

## 当前仓库事实

### 已验证

- 根 `package.json`：
  - `private: true`；
  - `packageManager: pnpm@10.33.0`；
  - Node.js engine 为 `>=24 <25`；
  - 已有 `build`、`check`、`test`、`typecheck` 和 Husky `prepare` scripts。
- `.nvmrc` 固定 Node.js `24.18.0`。
- `pnpm-workspace.yaml` 只包含 `packages/*`。
- 当前 publishable package candidates：
  - `packages/core/package.json` → `@openbackpack/core`
  - `packages/cli/package.json` → `openbackpack`
  - `packages/ai/package.json` → `@openbackpack/ai`
- 三个 package manifest 都已有 `files: ["dist"]` 和相同的 repository URL。
- `openbackpack` 与 `@openbackpack/ai` 使用 `workspace:*` 依赖 `@openbackpack/core`。
- TypeScript build 生成 JavaScript、declarations、source maps 和 declaration maps；本设计不因源码仓库和包均为
  public 而默认禁止这些 maps，但 pack 检查必须明确允许它们。
- 当前 `pnpm check` 运行 format、lint、typecheck 和 Knip；它尚未覆盖 tests、build 和 publish artifact validation。
- 当前只有 `.husky/pre-commit`，内容为 `pnpm precommit`；没有服务器端保护的替代物，也没有本地
  `pre-push` main guard。
- 当前没有 `.github/workflows/`、`.changeset/`、`CODEOWNERS` 或发布 runbook。
- GitHub connector 在 2026-07-29 验证：
  - repository 为 `GrahamQuan/openbackpack`；
  - visibility 为 `public`；
  - default branch 为 `main`；
  - repository 归个人账号而不是 GitHub Organization 所有。
- 当前工作树位于 `feature/0.1.0`，且大量 MVP 文件尚未跟踪。本 spec 之外的现有改动不属于本功能。

### 实施前必须确认

- npm `@openbackpack` scope 的 ownership、package create 权限，以及三个 package name 的 ownership/可用性；
- 至少有一名独立 maintainer 可以 review 由仓库所有者创建的 Feature PR，并可以担任 `npm` Environment
  reviewer；若只有一个 maintainer，启用“禁止 self-review”会故意使发布保持 blocked；
- 三个 npm package records 是否已经存在。若不存在，执行本 spec 的一次性 bootstrap 流程；
- GitHub repository/organization 的上级 policy 是否允许所需 Actions，并允许 `GITHUB_TOKEN` 创建 Version PR。

如果 scope、package name 或第二名 reviewer 不满足，不得静默放宽安全规则或更换 package identity；应停止并由维护者作出
明确决定。

## 目标

1. 所有进入 `main` 的变更都必须通过 PR、review 和 required CI。
2. Feature PR 合并只集成源码，不直接发布 npm。
3. 所有 consumer-visible package changes 都由 Changeset 描述。
4. Version PR 清晰呈现版本、CHANGELOG 和被消费的 Changesets，并作为发布授权边界。
5. 正式 npm 发布只允许从 reviewed `main` commit、GitHub-hosted runner 和 protected `npm` Environment 发起。
6. 正式发布使用 OIDC，自动生成 npm provenance，不保留长期写 Token。
7. npm artifacts、Git tags 和版本号不可覆盖。
8. public fork PR 只能获得只读权限，不能读取发布身份或触发发布。
9. 配置、runbook 和自动检查足以让另一名维护者独立操作和排障。

## 非目标

- 不在本 spec 中实现 OpenBackpack MVP 功能。
- 不改变 CLI command、Capability、Manifest 或 Schema 的产品契约。
- 除现有的 unscoped `openbackpack` CLI 外，不决定其他 `@openbackpack/*` 之外的新 package。
- 不引入独立版本发布；第一阶段使用 fixed group。
- 不建立 prerelease channel 自动化；高风险发布可在后续 spec 中引入 `next` 或 npm staged publishing。
- 不把 GitHub Packages、Git dependencies、workspace paths 或 `pnpm link` 作为发布渠道。
- 不执行 npm publish、GitHub release、tag、repository settings mutation 或 release rollout；这些是实现后单独授权的操作。

## 设计

### 1. Package 发布契约

根 package 保持 `private: true`，不会被 Changesets 或 npm 发布。

三个公开 package manifest 必须满足：

- `name` 使用 `@openbackpack/core`、`openbackpack`、`@openbackpack/ai`；
- `publishConfig.access` 为 `public`；
- `files` 精确为 `["dist"]`；
- `repository.type` 和 `repository.url` 使用统一 canonical value，并精确匹配
  `https://github.com/GrahamQuan/openbackpack`；
- 增加正确的 `repository.directory`；
- `license` 保持 `MIT`；
- runtime exports、types 和 CLI `bin` 均指向实际 build outputs；
- 内部 publishable dependency 从 `workspace:*` 改为 `workspace:^`，使 pack 后得到正常 semver range；
- package root 包含 npm-safe README 和 license information；
- 不发布 `src`、tests、`.turbo`、本地缓存、内部草稿或任意 credentials。

新增 repository script `release:check`，至少验证：

1. 自动发现 `packages/*/package.json` 中所有非 private packages，禁止手写第二份 package list。
2. manifest 的 public access、repository metadata、`files`、exports、types 和 bin targets。
3. build 后所有公开 export/bin targets 存在。
4. `npm pack --dry-run --json` 或等价 pack inspection 只包含明确 allowlisted 内容。
5. pack 后 manifest 不含 `workspace:` protocol。
6. 将三个 tarballs 安装进临时 consumer：
   - import `@openbackpack/core`；
   - import `@openbackpack/ai`；
   - 执行 `openbackpack --version` 和 `openbp --version`；
   - 禁止从 workspace source 解析模块。
7. 临时目录使用系统 temp directory，并在正常和失败路径清理。

source maps 和 declaration maps 可以存在于 `dist`，但 validator 应把这个选择写成显式 allowlist，避免无意扩大
artifact。

### 2. 根验证命令

根 scripts 调整为一个可本地复现的 baseline gate：

```text
pnpm check
  -> format:check
  -> lint
  -> knip
  -> typecheck
  -> test
  -> build
  -> release:check
```

具体 script composition 可以复用现有 scripts，但 `pnpm check` 必须覆盖上述全部阶段。CI、pre-push 和 release
workflow 调用同一个 `pnpm check`，不得维护三份互相漂移的命令列表。

所有 install 都使用 `pnpm install --frozen-lockfile`。manifest 或依赖变化必须同步更新 `pnpm-lock.yaml`。

### 3. Changesets 与版本策略

增加 `@changesets/cli`，并建立：

```text
.changeset/
├── README.md
└── config.json
```

`config.json` 的目标约束：

- `access: "public"`；
- `baseBranch: "main"`；
- `commit: false`；
- `ignore: []`；
- private packages 不 version、不 tag；
- `updateInternalDependencies: "patch"`；
- fixed group 精确包含：
  - `@openbackpack/core`
  - `openbackpack`
  - `@openbackpack/ai`

根 scripts 增加：

- `changeset`: 交互式创建 Changeset；
- `version-packages`: `changeset version` 后运行必要 formatter；
- `release`: 从干净构建开始，然后执行 `changeset publish`。

使用正常 semver：

- `patch`：向后兼容 bug fix、实现修正或不改变公开能力的 packaging fix；
- `minor`：向后兼容的新能力；在当前 `0.x` 阶段也用于计划内能力扩展；
- `major`：进入 `1.0.0` 或明确重定义稳定公开契约。

不得增加 patch-only 检查。每个 consumer-visible API、CLI behavior、package export、schema bundle 或 public
documentation change 都需要 Changeset。纯内部 spec、ADR、test 或 CI 文档变化可以没有 Changeset。

CI 在非 Version PR 的 pull request 上执行：

```sh
pnpm exec changeset status --since=origin/${BASE_BRANCH}
```

checkout 必须使用完整 history。Version PR branch `changeset-release/main` 明确豁免该检查，但不能豁免其他
`pnpm check` 阶段。

### 4. GitHub repository settings

#### General

- Default branch：`main`
- Merge methods：只启用 `Rebase merging`
- 禁用 merge commits
- 禁用 squash merging
- 启用 auto-merge
- 启用 “Always suggest updating pull request branches”
- 启用 “Automatically delete head branches”

#### Actions

- Default `GITHUB_TOKEN` permissions：read-only
- 允许 GitHub Actions 创建 pull requests，以便 Changesets 创建 Version PR
- 不允许 workflow 使用 `GITHUB_TOKEN` 自动提交 approving review
- public fork workflow policy：所有 external contributors 都需要 maintainer approval
- 只允许 GitHub-owned actions 和明确 allowlisted third-party actions
- policy 支持时，要求所有 `uses:` 使用完整 40-character commit SHA
- 启用 Dependabot GitHub Actions version updates；SHA 同行保留版本注释，例如 `# v6`
- 禁止 `pull_request_target`；若未来确有需要，必须单独安全评审
- public PR workflow 不使用 self-hosted runner

#### Security

- 启用 dependency graph、Dependabot alerts、Dependabot security updates；
- 启用 secret scanning 和 push protection；
- 启用 private vulnerability reporting；
- 添加根 `SECURITY.md`，说明受支持版本和私下报告渠道；
- 可在基础发布流程稳定后增加 CodeQL required check；不得先把尚未产生的 check 配成 required 而锁死 `main`。

### 5. `main` Ruleset

创建 repository-level branch ruleset：

```text
name: protect-main
enforcement: Active
target: main
bypass actors: user `GrahamQuan`（always）
```

Rules：

- restrict deletions；
- block force pushes；
- require linear history；
- require signed commits；
- require a pull request before merging；
- required approvals：至少 1；
- dismiss stale approvals when new commits are pushed；
- require review from Code Owners；
- require approval of the most recent reviewable push by someone other than the pusher；
- require all conversations to be resolved；
- require status check `quality`，source 固定为 GitHub Actions；
- required status checks 使用 strict mode：branch 必须与最新 `main` 同步；
- rules apply to所有其他 actors；只有 repository owner `GrahamQuan` 拥有显式 always bypass。

仓库当前由个人账号持有。GitHub Merge Queue 只适用于 organization-owned public repository，因此本阶段不配置
Merge Queue。若仓库迁移到 GitHub Organization，可用 Merge Queue 替换 strict up-to-date branch 要求，并为 CI 增加
`merge_group` trigger；该迁移不改变 npm 发布契约。

新增 tag ruleset，匹配 Changesets 实际生成的 `@openbackpack/<package>@<version>` tags：

- 允许创建新 release tags；
- 禁止更新既有 tags；
- 禁止删除既有 tags；
- 不允许 routine admin bypass。

实现时必须先在非生产 tag 或 dry-run 中确认匹配 pattern；不得使用一个误匹配所有普通开发 tags 的宽泛 pattern。

### 6. CODEOWNERS 与 PR contract

新增 `.github/CODEOWNERS`。默认 owner 覆盖整个仓库，发布敏感路径至少覆盖：

- `.github/workflows/`
- `.github/CODEOWNERS`
- `.changeset/`
- `package.json`
- `pnpm-lock.yaml`
- `pnpm-workspace.yaml`
- `packages/*/package.json`
- publish validation scripts
- release runbooks

在启用 ruleset 前，所有 listed owners 必须拥有 write access。不得列入尚未接受邀请或无法 review 的 identity。

新增 pull request template，要求：

- summary 和动机；
- 受影响 packages；
- Changeset 类型或无需 Changeset 的理由；
- 已执行的 checks；
- public API / CLI / package artifact 风险；
- rollback 或 consumer validation 方式；
- 对 workflow、permissions、OIDC、scope 或 package metadata 变化的安全说明。

Feature PR 合并只代表源码集成。Version PR 只允许包含 versions、CHANGELOG、Changeset 消费结果和由 version command
产生的 lockfile 变化；不得混入功能代码。

### 7. CI workflow

新增 `.github/workflows/ci.yml`：

- triggers：
  - `pull_request`
  - `push` 到 `main`
- workflow-level permissions：`contents: read`
- concurrency 按 workflow + ref 分组；新提交取消旧 CI
- runner：GitHub-hosted Ubuntu
- stable required job name：`quality`
- checkout 使用完整 history
- Node.js 精确读取或匹配 `.nvmrc` 的 `24.18.0`
- pnpm 精确匹配 `packageManager` 的 `10.33.0`
- `pnpm install --frozen-lockfile`
- 非 Version PR 执行 Changeset status
- 执行 `pnpm check`
- 不读取 secrets，不申请 write permissions，不发布 package

所有 third-party actions 使用实施时验证过的完整 SHA，不在本 spec 中冻结一个可能过期的 SHA。Dependabot 负责后续
SHA 更新 PR，维护者 review upstream diff 后合并。

### 8. Release workflow

新增 `.github/workflows/release.yml`，保留 Changesets 的单 workflow state machine：

1. `main` 上仍有未消费 Changesets 时，创建或更新 `chore: release packages` Version PR。
2. Version PR 合并后，package versions 已更新且 Changesets 已消费；下一次 run 执行正式 npm publish、tags 和
   GitHub Releases。

Triggers：

- `push` 到 `main`
- `workflow_dispatch`

Controls：

- job 只有在 repository variable `NPM_RELEASE_ENABLED == "true"` 时运行；
- concurrency group 固定为 `release-main`，`cancel-in-progress: false`；
- job 使用 GitHub-hosted runner；
- job 绑定 protected Environment `npm`；
- permissions 只包含：
  - `contents: write`
  - `pull-requests: write`
  - `id-token: write`
- install 使用 frozen lockfile；
- release build 禁用 package-manager cache；
- 先执行完整 `pnpm check`；
- `changesets/action` 使用已验证的完整 SHA；
- action 使用 GitHub API commit mode，使 Version PR commits 和 release tags 由 GitHub App 签名；
- action 的 `publish` command 为 `pnpm release`；
- action 的 `version` command 为 `pnpm version-packages`；
- 只向 action 提供 GitHub 自动生成的 `GITHUB_TOKEN`；
- 不设置 `NPM_TOKEN`、`NODE_AUTH_TOKEN` 或其他 npm write credential。

`npm` Environment settings：

- required reviewer：至少一名独立 maintainer；
- prevent self-review：启用；
- deployment branches：只允许 protected `main`；
- disallow administrators bypass：启用；
- Environment name 必须与 npm Trusted Publisher 中的 `Environment name` 精确一致。

因为 Version PR creation 和 publish 复用一个 protected job，一个 release window 通常出现两次 Environment
approval：

1. 第一次批准运行后，Changesets 创建或更新 Version PR；不会 publish。
2. Version PR 被 review 并 merge 后，第二次批准运行才会 publish。

这是有意的双重人工边界，不应通过注入长期 Token 或移除 Environment 来简化。

`NPM_RELEASE_ENABLED` 默认和日常值为 `false`。打开 release window 的顺序：

1. 确认 Trusted Publishers、Environment reviewers 和 `main` ruleset；
2. 设置为 `true`；
3. 手动运行 Release 或等待 `main` push；
4. review 并 merge Version PR；
5. 批准正式 publish deployment；
6. registry 验证成功后立即恢复为 `false`。

### 9. npm Trusted Publishing

每个 package 单独配置：

```text
Provider: GitHub Actions
Organization or user: GrahamQuan
Repository: openbackpack
Workflow filename: release.yml
Environment name: npm
Allowed actions: npm publish
```

要求：

- GitHub repository 保持 public；
- npm packages 为 public；
- workflow 使用 GitHub-hosted runner；
- `id-token: write`；
- Node.js 不低于 npm Trusted Publishing 最低要求；当前 `24.18.0` 满足；
- release job 使用 npm CLI `11.5.1` 或更高版本，并在 workflow 中明确安装/验证，不依赖 runner 偶然版本；
- package `repository.url` 精确匹配 GitHub repository；
- 不显式关闭 provenance，也不需要添加 `--provenance`。

一次 OIDC 发布成功后，每个 package 的 Publishing access 设置为：

```text
Require two-factor authentication and disallow tokens
```

这会禁止传统 granular publish tokens，但不阻断 Trusted Publisher 的 OIDC。

### 10. 首次 npm bootstrap

如果三个 package records 尚不存在，Trusted Publisher 无法从 package settings 预先配置。执行一次单独、可审计的
bootstrap：

1. 确认 `@openbackpack` scope，以及三个 package names 的 ownership/可用性。
2. 将三个 publishable package manifests 的初始占位版本规范化为 `0.0.0`。
3. 为计划的首个稳定版本创建 Changeset；fixed group 最终产生统一 `0.1.0`。
4. 在 review 后的 `main` 上临时增加一个仅 `workflow_dispatch` 的 bootstrap workflow：
   - 使用 protected `npm` Environment；
   - 只允许 `main`；
   - 运行完整 `pnpm check`；
   - 使用短期、scope-limited granular token；
   - 以 `bootstrap` dist-tag 发布 `0.0.0`；
   - 不创建或移动正式 Changesets release tags。
5. 验证三个 `0.0.0` package records 后，立即：
   - 配置三个 Trusted Publishers；
   - 删除 bootstrap workflow；
   - 删除 GitHub Environment/Repository secret；
   - 在 npm 撤销 bootstrap token；
   - 提交删除 workflow 的 PR 并确认 `main` 不再引用 token。
6. 通过标准 Version PR + OIDC workflow 发布统一 `0.1.0` 到 `latest`。
7. 验证 provenance，再设置 “disallow tokens”。

bootstrap workflow 和 token 都不是稳态架构。不得为了方便把 bootstrap token 留作 fallback；OIDC 配置错误应修复
Trusted Publisher，而不是恢复长期 write credential。

如果 package records 已存在，则跳过 bootstrap publish，但仍须验证 ownership、当前版本、dist-tags、maintainers 和
Trusted Publisher，防止覆盖或降级现有 package。

### 11. 本地 Git workflow

每个 clone 推荐设置：

```sh
git config --local pull.rebase true
git config --local merge.ff only
git config --local fetch.prune true
git config --local push.default simple
```

分支命名：

- `feature/<name>`
- `fix/<name>`
- `refactor/<name>`
- `docs/<name>`
- `chore/<name>`

本地 workflow：

```sh
git switch main
git pull --ff-only origin main
git switch -c feature/<name>

# work
pnpm changeset        # consumer-visible package change
pnpm check

git fetch origin
git rebase origin/main
git push -u origin feature/<name>
```

已经推送的 branch 在 rebase 后只允许 `git push --force-with-lease`，禁止裸 `--force`。

Husky：

- `pre-commit` 保留 staged formatting/lint 和 typecheck 的快速反馈；
- 新增 `pre-push`：
  - 拒绝直接 push `refs/heads/main`；
  - 普通 branch push 前执行 `pnpm check`；
  - 删除 remote branch 或只 push tag 时不重复运行 full check；
  - GitHub Actions 明确绕过本地 Hook，由服务器端 workflow 负责。

Hook 可以被绕过，因此 ruleset 才是安全边界。runbook 必须明确禁止日常使用 `--no-verify` 或 `HUSKY=0`。

### 12. 发布验证、失败与回滚

发布成功不能只以 workflow 绿色为准。必须验证：

```sh
npm view @openbackpack/core version
npm view openbackpack version
npm view @openbackpack/ai version
```

还要验证：

- 三个版本相同；
- `latest` 指向预期版本；
- npm provenance 存在并指向正确 repository/workflow/commit；
- Git tags 指向发布所用 `main` commit；
- GitHub Releases 与 tags/CHANGELOG 一致；
- 从 registry 安装精确版本后，core/ai imports 和两个 CLI bin smoke tests 通过；
- `NPM_RELEASE_ENABLED` 已恢复为 `false`。

失败处理：

- Feature PR / Version PR CI 失败：修复后重新 review；除 repository owner 的显式 bypass 外，禁止 bypass merge。
- Environment 未批准：发布保持 pending；这不是失败，不得绕过。
- Version PR 已 merge 但 publish 失败：先查询 registry，确定是否部分发布，再 fix forward。
- 部分 fixed-group package 已发布：禁止复用版本；为全组创建下一版本并重新发布。
- bad release：消费者固定到 last-known-good version，对 bad version 执行 deprecate 并说明原因，然后发布新版本。
- 普通事故不得 unpublish；只有 security/legal incident 才按 npm policy 评估 unpublish。
- 不移动或删除已发布 tags，不重写 `main`。

## 受影响文件

实施预计新增或修改：

```text
.changeset/README.md
.changeset/config.json
.github/CODEOWNERS
.github/dependabot.yml
.github/pull_request_template.md
.github/workflows/ci.yml
.github/workflows/release.yml
.husky/pre-commit
.husky/pre-push
.nvmrc
SECURITY.md
package.json
pnpm-lock.yaml
packages/ai/package.json
packages/ai/README.md
packages/cli/package.json
packages/cli/README.md
packages/core/package.json
packages/core/README.md
scripts/check-publish-contents.ts
scripts/test-packed-packages.ts
docs/release/git-branch.md
docs/release/npm-bootstrap.md
docs/release/npm-release.md
```

具体可以把两个 publish scripts 合并为一个，只要职责、错误信息和验证覆盖不下降。一次性 bootstrap workflow 在完成后必须从
最终稳态 tree 删除。

不需要修改 `CONTEXT.md`：本功能没有改变 Capability domain language。是否增加 release-governance ADR 可在实现时判断；
只有当 fixed group 被确认是长期且难以反转的产品发布承诺时才新增 ADR，不把 ADR 当作本 spec 的副本。

## 实施阶段

### Phase 1：Package readiness

- 确认 npm scope/name/ownership，包括 unscoped `openbackpack` 的发布权限。
- 完善三个 package manifests、README、license packaging 和 internal ranges。
- 实现 `release:check` 与 packed consumer smoke tests。
- 将根 `pnpm check` 扩展为完整 gate。

### Phase 2：Changesets

- 安装并配置 Changesets fixed group。
- 添加 scripts 和 Changeset policy 文档。
- 为计划的 `0.1.0` 准备正确初始 version/Changeset，不直接 publish。

### Phase 3：CI 与本地 Git

- 增加 SHA-pinned CI、Dependabot、CODEOWNERS、PR template。
- 加强 Husky pre-push 和本地 Git runbook。
- 首次 CI 成功后再把稳定 job name `quality` 设为 required。

### Phase 4：GitHub 强制设置

- 配置 merge methods、Actions policy、security features。
- 创建并验证 `protect-main` ruleset。
- 创建不可更新/删除的 release tag ruleset。
- 创建 protected `npm` Environment。

不要在 required check 首次出现前启用对应 ruleset，否则初始配置 PR 会被锁死。设置顺序必须记录在 runbook。

### Phase 5：Release 与 OIDC

- 增加 release workflow，保持 `NPM_RELEASE_ENABLED=false`。
- 若需要，执行一次性 `0.0.0` bootstrap。
- 配置 Trusted Publishers。
- 删除并撤销 bootstrap credentials。
- 通过 Version PR 和 OIDC 发布 `0.1.0`。
- 验证 provenance、tags、GitHub Releases 和 registry consumer。
- 关闭 release window，并把 package publishing access 改为 disallow tokens。

## 自动验证

实现 PR 至少运行：

```sh
pnpm install --frozen-lockfile
pnpm check
git diff --check
```

发布配置变化还必须记录：

- 三个 `npm pack --dry-run --json` 结果；
- packed tarball manifest 中没有 `workspace:` protocol；
- 临时 consumer smoke test 结果；
- CI fork-safe permissions inspection；
- workflow YAML syntax validation；
- Changesets status、version dry-run 或临时 clone 验证；
- `release.yml` 在 `NPM_RELEASE_ENABLED=false` 时显示 skipped 且不请求 npm identity；
- tag ruleset pattern 不误匹配普通 tags。

首次发布操作必须额外记录 registry、provenance、tag SHA 和 GitHub Release 的验证结果，但不得把 Token 或 OIDC token
写入日志、issue、PR 或文档。

## Definition of Done

- 除显式 bypass user `GrahamQuan` 外，`main` 不能被直接 push、force-push 或删除。
- 只有 rebase merge，且非 bypass actor 的 PR 必须获得所需 review、CODEOWNERS review、conversation resolution 和绿色
  `quality`。
- public fork PR 只读、无 secrets、不能触发 publish。
- 所有公开包变更有 Changeset；Version PR 通过同一完整检查。
- 三个 packages 使用 fixed group 和正常 semver。
- pack artifacts 只包含明确公开内容，内部依赖已转换为 semver range。
- 日常 release workflow 不包含 npm write token，只使用 OIDC。
- `npm` Environment 要求独立 reviewer、禁止 self-review、只允许 protected `main`。
- npm Trusted Publisher 精确绑定 `GrahamQuan/openbackpack`、`release.yml` 和 `npm` Environment。
- public npm releases 自动包含 provenance。
- bootstrap workflow、secret 和 token 已全部删除/撤销。
- 已发布版本和 tags 不可覆盖；runbook 描述验证、partial publish、deprecate 和 fix-forward。
- `NPM_RELEASE_ENABLED` 默认恢复为 `false`。

## 风险与缓解

| 风险                                                 | 缓解                                                                                          |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 个人仓库没有 Merge Queue                             | 使用 strict up-to-date required checks；迁移到 Organization 后再启用 Merge Queue              |
| 只有一个 maintainer 导致 review/environment deadlock | 在启用 prevent self-review 前增加独立 maintainer；不通过放宽规则解决                          |
| Ruleset 在 required check 首次出现前锁死配置 PR      | 先合并 workflow 并产生 `quality`，再启用 ruleset                                              |
| Version PR bot commit 不满足 signed-commit rule      | Changesets action 使用 GitHub API commit mode，并在启用规则前验证                             |
| public fork 修改 workflow 试图窃取权限               | `pull_request` + read-only token + no secrets + external approval；禁止 `pull_request_target` |
| action tag 被上游移动                                | 所有 actions 固定完整 SHA，Dependabot 通过 reviewed PR 更新                                   |
| bootstrap token 泄露或长期残留                       | scope-limited、短期、protected Environment、一次性 workflow、成功后立即撤销和删除             |
| fixed group 部分发布                                 | serialized release、完整 preflight；发生后只 fix forward 到新统一版本                         |
| package metadata 与 Trusted Publisher 不一致         | `release:check` 强制 canonical repository metadata，发布前逐包审计                            |
| release window 长期开启                              | runbook checklist 和发布后验证将 `NPM_RELEASE_ENABLED=false` 作为完成条件                     |

## 官方参考

- [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)
- [npm package publishing 2FA](https://docs.npmjs.com/requiring-2fa-for-package-publishing-and-settings-modification/)
- [GitHub ruleset rules](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitHub deployment environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
- [GitHub Actions repository settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)
- [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use)
- [GitHub Merge Queue availability](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)
- [Changesets action](https://github.com/changesets/action)
