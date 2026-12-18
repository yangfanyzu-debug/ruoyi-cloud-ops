
# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

---

## 5. 部署流程

### 远端服务器

- IP: `49.51.194.37`，SSH: `root@49.51.194.37`
- 远端部署参考文档: `/Users/yangfan/workspace/codex/workstation/middleware-deployment.md`

### 前端部署

Nginx 静态目录: `/opt/middleware-stack/data/nginx-html/`，该目录是**多应用共享**的：

| 路径 | 应用 |
|------|------|
| `/` | ruoyi-ui（本项目） |
| `/dblens/` | DBlens 前端 |
| `/skill-ide/` | Skill-IDE 前端 |
| `/agent-platform/` | Agent Platform 前端 |

**部署 ruoyi-ui 前端：**

```bash
# 1. 构建
cd ruoyi-ui && npm run build:prod

# 2. 同步到远端（禁止使用 --delete！会删除其他应用的静态文件）
rsync -avz ruoyi-ui/dist/ root@49.51.194.37:/opt/middleware-stack/data/nginx-html/
```

> ⚠️ **绝对不要加 `--delete`**：该目录被多个应用共用，`rsync --delete` 会删除其他应用的静态文件。

### 数据库操作

菜单数据在 MySQL `ry-cloud.sys_menu` 表中。执行 SQL 脚本时务必指定字符集，否则中文会乱码：

```bash
ssh root@49.51.194.37 "docker exec mysql57 mysql -uroot -p'<password>' \
  --default-character-set=utf8mb4 ry-cloud < script.sql"
```

SQL 脚本模板中必须加 `SET NAMES utf8mb4;`。

### 部署原则

- **最小改动**：只部署实际变更的部分，不要做无关的额外操作（如重启不需要重启的服务、检查不相关的配置）
- **操作前确认影响范围**：特别是 `rsync`、`rm`、`docker restart` 等操作，先确认目标目录/容器的影响范围
- **事后验证**：部署后用 curl 验证各应用 HTTP 状态码

---

## 6. 历史教训

### 2026-07-02：rsync --delete 误删其他应用

- **错误**：部署 ruoyi-ui 前端时使用了 `rsync --delete`，删除了同一 nginx 目录下的 dblens、skill-ide、agent-platform 静态文件
- **根因**：未意识到 `/opt/middleware-stack/data/nginx-html/` 是多应用共享目录
- **修复**：skill-ide/agent-platform 从远端源目录恢复，dblens 从本地 `/Users/yangfan/workspace/codex/DBlens/frontend` 重新构建部署
- **教训**：使用 `--delete` 前必须确认目标目录不是共享目录；部署到子目录的场景先检查目录结构

### 2026-07-02：菜单乱码修复过度操作

- **问题**：数据库两条菜单记录中文乱码，直接 UPDATE 即可修复
- **过度操作**：额外检查了 JDBC URL、Nacos 配置、Redis 缓存、重启了 ruoyi-system 服务、修改了所有 SQL 文件
- **教训**：修什么就修什么，不要顺手"优化"周边。`CTO / 3` 原则：用户问什么就做什么，操作量控制在最小范围
