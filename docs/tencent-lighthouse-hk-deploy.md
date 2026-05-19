# 腾讯云 Lighthouse（中国香港）小白部署操作说明书

这份文档是给 **第一次买云服务器、第一次部署网站** 的人写的。

目标只有一个：

- 把当前这套应用部署到 **腾讯云 Lighthouse 中国香港**
- 能通过域名访问
- 能登录管理员
- 能创建备份

如果你完全不懂服务器，也可以照着这份文档一步一步做。

---

## 一、你现在要得到什么

做完这份文档后，你应该得到：

1. 一台已经买好的腾讯云 Lighthouse 服务器
2. 一个能正常访问的网站域名
3. 一套正在运行的 Node 服务
4. 一个可用的管理员后台入口
5. 一套可以手动备份、恢复的线上环境

---

## 二、上线前你要先准备好的东西

在开始之前，请先准备这 5 样：

### 1. 腾讯云账号
- 能正常登录腾讯云控制台

### 2. 一台 Lighthouse 服务器
建议购买配置：

- **地域**：中国香港
- **系统**：Ubuntu 22.04 LTS
- **配置**：2核4G
- **系统盘**：50GB SSD 或以上

### 3. 一个域名
例如：

- `beta.xxx.com`
- `test.xxx.cn`

只要你能控制这个域名的 DNS 解析就可以。

### 4. 项目代码仓库地址
比如：

- GitHub 仓库地址
- GitLab 仓库地址

### 5. 大模型 API Key
至少准备你线上要用的模型密钥，例如：

- DeepSeek API Key
- OpenAI API Key（如果你用）

---

## 三、整体步骤总览

你实际要做的事情，按顺序就是这 9 步：

1. 买服务器
2. 登录服务器
3. 安装软件环境
4. 拉代码
5. 配 `.env.local`
6. 启动服务
7. 配 `systemd`
8. 配 `nginx + HTTPS`
9. 登录后台验证并备份

你不用一下子理解全部，跟着做就行。

---

## 四、第一步：买服务器

### 4.1 登录腾讯云控制台
打开：

- https://console.cloud.tencent.com/

登录你的腾讯云账号。

### 4.2 进入 Lighthouse
在腾讯云搜索框里搜索：

- `轻量应用服务器`

点进去。

### 4.3 购买时这样选

- **地域**：中国香港
- **镜像**：Ubuntu 22.04 LTS（纯净版）
- **套餐**：2核4G
- **系统盘**：50GB SSD 或以上
- **公网带宽**：4Mbps 起，最好 5Mbps

### 4.4 记下这两个信息
买完后你会看到：

- **公网 IP**
- **登录密码** 或你设置的密钥方式

把公网 IP 记下来，后面会用。

---

## 五、第二步：放行端口

### 5.1 进入服务器详情页
在 Lighthouse 控制台里点进你刚买的服务器。

### 5.2 找到“防火墙”或“防火墙规则”
你至少要放行这 3 个端口：

- `22`：给 SSH 登录用
- `80`：给 HTTP 用
- `443`：给 HTTPS 用

### 5.3 如果没有规则，就新增
新增时这样填：

- 协议：TCP
- 端口：22
- 来源：0.0.0.0/0

再分别加：

- 80
- 443

---

## 六、第三步：登录服务器

### 6.1 Mac 打开终端
你现在用的是 Mac，就打开：

- `终端 Terminal`

### 6.2 执行登录命令
把下面这条里的 IP 换成你的服务器公网 IP：

```bash
ssh ubuntu@你的服务器公网IP
```

例如：

```bash
ssh ubuntu@43.123.123.123
```

### 6.3 第一次登录时会问你是否信任
看到类似：

```bash
Are you sure you want to continue connecting (yes/no)?
```

输入：

```bash
yes
```

然后回车。

### 6.4 输入密码
输入你在腾讯云设置的服务器密码。

> 注意：输入密码时屏幕上通常**不会显示字符**，这是正常的。  
> 直接输完回车即可。

如果成功，你会看到类似：

```bash
ubuntu@VM-xxx:~$
```

这就说明已经进服务器了。

---

## 七、第四步：安装服务器基础软件

登录进服务器后，按顺序复制执行下面命令。

### 7.1 更新系统软件列表

```bash
sudo apt update
```

### 7.2 安装基础工具

```bash
sudo apt install -y git curl nginx sqlite3
```

这一步会安装：

- `git`：拉代码
- `curl`：下载脚本和调接口
- `nginx`：网站反向代理
- `sqlite3`：数据库工具

### 7.3 安装 Node.js 20

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt install -y nodejs
```

### 7.4 检查安装是否成功

```bash
node -v
npm -v
sqlite3 --version
nginx -v
```

如果能看到版本号，就说明成功了。

---

## 八、第五步：拉项目代码

### 8.1 创建部署目录

```bash
sudo mkdir -p /srv/agent
sudo chown -R $USER:$USER /srv/agent
cd /srv/agent
```

### 8.2 克隆代码仓库
把下面地址替换成你的仓库地址：

```bash
git clone 你的仓库地址 .
```

例如：

```bash
git clone https://github.com/你的用户名/agent.git .
```

### 8.3 安装项目依赖

```bash
npm install
```

### 8.4 创建运行目录

```bash
mkdir -p data/runtime/backups data/runtime/logs
```

这一步很重要，因为应用运行时会写：

- 数据库
- 备份
- 日志

---

## 九、第六步：配置环境变量 `.env.local`

### 9.1 新建配置文件

```bash
nano .env.local
```

### 9.2 至少填这些内容
下面是一个示例，你可以直接照着填，再把值换成你自己的：

```env
NODE_ENV=production

AGENT_BOOTSTRAP_ADMIN_USERNAME=admin
AGENT_BOOTSTRAP_ADMIN_PASSWORD=这里换成你自己的强密码
AGENT_BOOTSTRAP_ADMIN_DISPLAY_NAME=管理员
AGENT_ENABLE_DEMO_ACCOUNT=false

DEEPSEEK_API_KEY=这里填你的DeepSeek密钥
```

如果你还用了别的模型供应商，也把对应 key 一起填进去。

### 9.3 保存并退出
在 `nano` 里：

1. 按 `Control + O`
2. 回车保存
3. 按 `Control + X` 退出

### 9.4 检查配置是否通过

```bash
npm run config:check
```

如果输出没有报关键错误，就可以继续。

---

## 十、第七步：跑测试

正式启动前，先执行：

```bash
npm test
```

如果最后看到测试通过，就继续。

如果报错，不要硬跳过，先把报错发我。

---

## 十一、第八步：先手工启动一次

### 11.1 启动服务

```bash
npm run start
```

### 11.2 新开一个终端窗口，本地访问
在你自己的 Mac 上浏览器打开：

- `http://你的服务器公网IP:4173`

如果能打开页面，说明应用本身能跑。

### 11.3 停掉手工启动
回到服务器终端，按：

- `Control + C`

把手工启动停掉。

---

## 十二、第九步：配置 systemd 开机自启

这一步是为了让服务：

- 后台常驻
- 崩了自动重启
- 服务器重启后自动起来

### 12.1 创建服务文件

```bash
sudo nano /etc/systemd/system/agent.service
```

把下面内容完整贴进去：

```ini
[Unit]
Description=Guanyuan Agent
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/srv/agent
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

### 12.2 保存退出
还是：

1. `Control + O`
2. 回车
3. `Control + X`

### 12.3 让 systemd 生效并启动

```bash
sudo systemctl daemon-reload
sudo systemctl enable agent
sudo systemctl start agent
sudo systemctl status agent
```

### 12.4 看到什么算成功
如果状态里看到类似：

- `active (running)`

就说明服务已经正常挂起来了。

### 12.5 常用命令

重启服务：

```bash
sudo systemctl restart agent
```

停止服务：

```bash
sudo systemctl stop agent
```

查看日志：

```bash
sudo journalctl -u agent -n 100 --no-pager
```

---

## 十三、第十步：配置域名解析

### 13.1 进入你的域名管理后台
在你买域名的地方找到 DNS 解析。

### 13.2 新增一条 A 记录
例如你想用：

- `beta.xxx.com`

就新增：

- 主机记录：`beta`
- 记录类型：`A`
- 记录值：你的服务器公网 IP

保存后，等几分钟生效。

---

## 十四、第十一步：配置 Nginx

### 14.1 创建站点配置文件

```bash
sudo nano /etc/nginx/sites-available/agent
```

贴入下面内容，把域名换成你自己的：

```nginx
server {
    listen 80;
    server_name beta.你的域名.com;

    location / {
        proxy_pass http://127.0.0.1:4173;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 14.2 启用配置

```bash
sudo ln -sf /etc/nginx/sites-available/agent /etc/nginx/sites-enabled/agent
```

### 14.3 删除默认站点（如果你想避免冲突）

```bash
sudo rm -f /etc/nginx/sites-enabled/default
```

### 14.4 检查 Nginx 配置

```bash
sudo nginx -t
```

如果看到：

- `syntax is ok`
- `test is successful`

说明配置没问题。

### 14.5 重启 Nginx

```bash
sudo systemctl restart nginx
```

这时你应该已经可以通过：

- `http://你的域名`

访问了。

---

## 十五、第十二步：配置 HTTPS

### 15.1 安装 certbot

```bash
sudo apt install -y certbot python3-certbot-nginx
```

### 15.2 申请证书
把域名换成你自己的：

```bash
sudo certbot --nginx -d beta.你的域名.com
```

### 15.3 过程中会问几个问题

#### 问邮箱
填你自己的邮箱。

#### 问是否同意协议
输入：

```bash
Y
```

#### 问是否跳转 HTTPS
建议选：

- **2: Redirect**

这样用户访问 `http://` 会自动跳到 `https://`

### 15.4 完成后验证
浏览器打开：

- `https://你的域名`

如果能正常打开，而且没有“不安全”提示，就成功了。

---

## 十六、第十三步：上线后第一次检查

现在请按这个顺序检查：

### 16.1 首页是否能打开
- 匿名用户是否能直接起卦

### 16.2 管理员是否能登录
用你在 `.env.local` 里设置的：

- `AGENT_BOOTSTRAP_ADMIN_USERNAME`
- `AGENT_BOOTSTRAP_ADMIN_PASSWORD`

登录。

### 16.3 管理员页面是否正常
确认能打开：

- 资料库
- 登录审计
- 运行状态

### 16.4 做第一次备份
在服务器上执行：

```bash
cd /srv/agent
npm run ops:backup
```

如果成功，就说明你的运行目录和备份链路都正常。

---

## 十七、第十四步：常用运维命令

以后你最常用的就是这些：

### 查看服务状态

```bash
sudo systemctl status agent
```

### 重启应用

```bash
sudo systemctl restart agent
```

### 查看应用日志

```bash
sudo journalctl -u agent -n 100 --no-pager
```

### 创建备份

```bash
cd /srv/agent
npm run ops:backup
```

### 清理旧备份

```bash
cd /srv/agent
npm run ops:backup:prune
```

### 从备份恢复

```bash
cd /srv/agent
npm run ops:backup:restore -- data/runtime/backups/你的备份文件.sqlite
```

---

## 十八、第十五步：以后更新代码怎么做

以后你改了代码，要更新线上版本，按这个顺序：

```bash
cd /srv/agent
git pull
npm install
npm test
sudo systemctl restart agent
```

如果有配置项变化，再补：

```bash
npm run config:check
```

---

## 十九、如果出问题，先看哪里

### 页面打不开
先看：

```bash
sudo systemctl status agent
sudo systemctl status nginx
```

### Nginx 配置错了
看：

```bash
sudo nginx -t
```

### Node 服务报错
看：

```bash
sudo journalctl -u agent -n 200 --no-pager
```

### 应用内部错误
还可以去项目目录看：

- `data/runtime/logs/`

---

## 二十、给小白的最后建议

你现在不用追求“一次性全懂”，只要记住：

1. **先把服务器买对**
2. **先把服务跑起来**
3. **先把域名和 HTTPS 配好**
4. **先确保管理员能登录**
5. **先做一份备份**

做到这五步，你这套内测环境就已经算真正上线了。

---

## 二十一、最短执行顺序（如果你只想看最核心）

按这个顺序一条条做：

1. 买 Lighthouse 中国香港
2. 放行 22 / 80 / 443
3. `ssh ubuntu@公网IP`
4. 安装 `git curl nginx sqlite3 nodejs`
5. `sudo mkdir -p /srv/agent && sudo chown -R $USER:$USER /srv/agent && cd /srv/agent`
6. `git clone 仓库地址 .`
7. `npm install`
8. `mkdir -p data/runtime/backups data/runtime/logs`
9. 配 `.env.local`
10. `npm run config:check`
11. `npm test`
12. `npm run start` 先手工验证
13. 配 `systemd`
14. 配 `nginx`
15. 配 HTTPS
16. 管理员登录
17. `npm run ops:backup`

---

如果你愿意，接下来我们就可以进入 **“你做一步，我陪你看一步”** 的模式。  
你先去买服务器，买完把：

- 公网 IP
- 系统版本
- 你现在卡在哪一步

告诉我，我就直接带你走下一步。
