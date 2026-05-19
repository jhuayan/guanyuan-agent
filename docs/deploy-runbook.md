# 部署 / 备份 / 恢复 Runbook

这份 runbook 面向上线前和内测期管理员，目标是把最小可用的运维动作收成一套固定流程。

## 1. 部署前检查

上线或更新前，先确认这几件事：

1. `npm test` 全量通过
2. `npm run config:check` 没有缺关键配置
3. 用 `admin / admin123456` 登录，确认这 3 个页面正常：
   - `资料库`
   - `登录审计`
   - `运行状态`
4. `运行状态` 页能看到：
   - 服务运行概览
   - 最近错误
   - 备份清单

## 2. 本地启动

```bash
npm run dev
```

默认地址：

```text
http://localhost:4173
```

## 3. 创建运行时备份

推荐在每次部署前、批量导入资料前、调整 SQLite 结构前各做一份备份。

命令行创建：

```bash
npm run ops:backup
```

也可以在管理员的 `运行状态` 页面直接点击“创建备份”。

备份文件默认写到：

```text
data/runtime/backups/
```

## 4. 清理旧备份

默认策略：

- 保留最近 `10` 份
- 同时清掉 `30` 天前旧备份

命令行清理：

```bash
npm run ops:backup:prune
```

也可以在管理员的 `运行状态` 页面点击“清理旧备份”。

## 5. 从备份恢复

恢复前先停掉当前服务，然后执行：

```bash
npm run ops:backup:restore -- data/runtime/backups/<backup-file>.sqlite
```

恢复后再重新启动：

```bash
npm run dev
```

## 6. 错误日志位置

运行时错误会落盘到：

```text
data/runtime/logs/server-errors.ndjson
```

管理员也可以在 `运行状态` 页面直接看最近几条错误。

## 7. 上线前最小操作顺序

建议每次发布都按这个顺序走：

1. `npm test`
2. `npm run config:check`
3. `npm run ops:backup`
4. 启动服务并快速 smoke：
   - 匿名起一卦
   - 普通用户登录
   - 管理员登录
   - 运行状态页正常
5. 再开放给内测用户

## 8. 回滚最短路径

如果上线后发现严重问题，最短回滚路径是：

1. 停服务
2. 找最近一份可用备份
3. 执行恢复命令
4. 重启服务
5. 管理员登录后检查：
   - 运行状态
   - 最近错误
   - 关键卦例是否还在
