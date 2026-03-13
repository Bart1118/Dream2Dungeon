# Dream2Dungeon MVP

一个可运行的最小闭环版本：上传文本+图片创建冒险，生成故事骨架，A/B/C 分支推进，一致性检查，可选像素风封面生成，以及分享页。

## 功能
- 上传文字与图片创建冒险
- 自动生成故事骨架（世界观、角色、三幕、5-8 节点）
- A/B/C 分支推进接口
- 一致性检查模块
- 像素风封面生成（可选开关）
- 分享页只读展示

## 技术栈
- 后端：Node.js + Express + SQLite
- 前端：原生 HTML/JS/CSS（静态页面）

## 启动
```bash
npm install
npm run dev
```

访问 `http://localhost:3000`。

## 冒烟测试
服务启动后执行：
```bash
bash scripts/smoke.sh
```
将自动完成：创建冒险 → 分支推进 → 一致性检查，并输出分享链接。

## 环境变量
复制并按需修改：
```bash
cp .env.example .env
```
当前支持：
- `PORT`：服务端口（默认 3000）

## API（MVP）
- `POST /api/adventures` 创建冒险（multipart: title/text/image/enablePixelCover）
- `GET /api/adventures/:id` 获取冒险详情
- `POST /api/adventures/:id/branches` 推进分支（nodeIndex + choice A/B/C）
- `POST /api/adventures/:id/consistency` 一致性检查
- `POST /api/rooms/join` 按房间码加入（body: roomCode, nickname）
- `GET /api/share/:shareId` 获取分享数据（含房间玩家）
- `GET /share/:shareId` 分享页

## 目录结构
- `server.js` 后端服务
- `db.js` 数据库初始化
- `story.js` 故事生成与一致性检查
- `public/` 前端页面与脚本
- `uploads/` 上传图片与像素封面
- `data/` SQLite 数据库

