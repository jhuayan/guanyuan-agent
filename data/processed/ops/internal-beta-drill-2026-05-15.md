# 内测环境部署与备份恢复演练

日期：2026-05-15  
环境：本地内测实例  
地址：`http://localhost:4274`

## 1. 内测环境启动结果

- 已启动独立内测实例：
  - `PORT=4274 npm run dev`
- 启动日志确认：
  - Dev server running at `http://localhost:4274`
  - 已加载 `.env.local`
  - 当前解释模型：`deepseek / deepseek-v4-flash`

## 2. 管理员入口验证

已使用管理员账号完成登录：

- 用户名：`admin`
- 角色：`admin`
- 权限：
  - `state:own`
  - `cases:own`
  - `auth:self`
  - `admin:users`
  - `admin:pages`

## 3. 运行状态接口验证

通过管理员会话成功调用：

- `GET /api/admin/ops`

返回结果摘要：

- 数据库路径：`data/runtime/app-state.sqlite`
- 数据库大小：`1658880 bytes`
- 用户数：`15`
- 会话数：`5`
- 卦例数：`8`
- 认证审计数：`5`
- 当前锁定用户名数：`0`
- 请求错误数：`0`

## 4. 运行时备份接口验证

通过管理员会话成功调用：

- `POST /api/admin/backup`

新建备份：

- 备份文件：
  `data/runtime/backups/app-state-20260515T015036.sqlite`
- 元数据文件：
  `data/runtime/backups/app-state-20260515T015036.json`
- 大小：
  `1658880 bytes`

## 5. 隔离版恢复演练

为了不影响当前实际运行库，这次恢复演练使用了临时运行库完成。

临时目录：

- `/var/folders/w5/241_dk5940b4q__06g7f4xm40000gn/T/agent-internal-beta-drill-OoWlUt`

演练步骤：

1. 创建临时 `app-state.sqlite`
2. 写入初始内容：`internal-beta-before`
3. 创建备份
4. 篡改运行库内容：`internal-beta-after`
5. 执行恢复
6. 再次读取运行库

结果：

- 恢复前内容：`internal-beta-after`
- 恢复后内容：`internal-beta-before`
- 结论：**恢复成功，备份文件可用**

## 6. 这次演练的结论

这次已经验证通过的部分：

- 内测实例可以独立启动
- 管理员可以正常登录
- 管理员运行状态接口可用
- 管理员运行时备份接口可用
- 备份恢复逻辑在隔离运行库中验证通过

这次没有直接对当前真实运行库执行恢复覆盖，避免影响现有数据；真实回滚时可按 `docs/deploy-runbook.md` 里的流程执行。
