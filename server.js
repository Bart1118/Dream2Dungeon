import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb, initDb, toDb, ensureDataDir } from './db.js';
import { generateSkeleton, generateBranch, consistencyCheck, generatePixelCoverSvg } from './story.js';
import crypto from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

const uploadDir = path.join(process.cwd(), 'uploads');
const coverDir = path.join(uploadDir, 'covers');
fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(coverDir, { recursive: true });
ensureDataDir();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '') || '.png';
    const name = `upload-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, name);
  }
});
const upload = multer({ storage });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(uploadDir));
app.use('/', express.static(path.join(__dirname, 'public')));

const db = openDb();
const dbp = toDb(db);
await initDb(db);

function now() {
  return new Date().toISOString();
}

function shareId() {
  return crypto.randomUUID().split('-')[0];
}

function roomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

app.post('/api/adventures', upload.single('image'), async (req, res) => {
  try {
    const title = (req.body.title || '').trim();
    const inputText = (req.body.text || '').trim();
    const enablePixelCover = req.body.enablePixelCover === 'true' || req.body.enablePixelCover === '1' || req.body.enablePixelCover === 'on';

    if (!inputText) {
      return res.status(400).json({ error: '请输入冒险文本。' });
    }

    const imagePath = req.file ? `/uploads/${req.file.filename}` : null;
    const seed = `${title}-${inputText}-${Date.now()}`;
    const skeleton = generateSkeleton({ title, inputText, seed });

    let coverPath = imagePath;
    if (enablePixelCover) {
      const svg = generatePixelCoverSvg({ title: skeleton.title, seed });
      const coverFile = `cover-${Date.now()}-${Math.random().toString(36).slice(2)}.svg`;
      const coverFullPath = path.join(coverDir, coverFile);
      fs.writeFileSync(coverFullPath, svg, 'utf8');
      coverPath = `/uploads/covers/${coverFile}`;
    }

    const share = shareId();
    const room = roomCode();

    const result = await dbp.run(
      `INSERT INTO adventures (title, input_text, image_path, cover_path, skeleton_json, pixel_cover_enabled, share_id, room_code, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      , [
        skeleton.title,
        inputText,
        imagePath,
        coverPath,
        JSON.stringify(skeleton),
        enablePixelCover ? 1 : 0,
        share,
        room,
        now()
      ]
    );

    const adventureId = result.lastID;

    res.json({
      id: adventureId,
      shareId: share,
      roomCode: room,
      skeleton,
      coverUrl: coverPath
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '创建失败。' });
  }
});

app.get('/api/adventures/:id', async (req, res) => {
  const adventure = await dbp.get('SELECT * FROM adventures WHERE id = ?', [req.params.id]);
  if (!adventure) return res.status(404).json({ error: '未找到冒险。' });
  res.json({
    id: adventure.id,
    title: adventure.title,
    inputText: adventure.input_text,
    coverUrl: adventure.cover_path,
    skeleton: JSON.parse(adventure.skeleton_json),
    shareId: adventure.share_id,
    roomCode: adventure.room_code
  });
});

app.post('/api/adventures/:id/branches', async (req, res) => {
  const adventure = await dbp.get('SELECT * FROM adventures WHERE id = ?', [req.params.id]);
  if (!adventure) return res.status(404).json({ error: '未找到冒险。' });
  const skeleton = JSON.parse(adventure.skeleton_json);
  const nodeIndex = Number(req.body.nodeIndex);
  const choice = String(req.body.choice || 'A').toUpperCase();
  if (Number.isNaN(nodeIndex) || !skeleton.nodes[nodeIndex]) {
    return res.status(400).json({ error: '节点不存在。' });
  }
  if (!['A', 'B', 'C'].includes(choice)) {
    return res.status(400).json({ error: '选择无效。' });
  }

  const existing = await dbp.get(
    'SELECT * FROM branches WHERE adventure_id = ? AND node_index = ? AND choice = ?',
    [req.params.id, nodeIndex, choice]
  );

  if (existing) {
    return res.json(JSON.parse(existing.content));
  }

  const branch = generateBranch({
    skeleton,
    nodeIndex,
    choice,
    seed: `${adventure.title}-${adventure.input_text}-${adventure.created_at}`
  });

  await dbp.run(
    `INSERT INTO branches (adventure_id, node_index, choice, content, created_at)
     VALUES (?, ?, ?, ?, ?)`
    , [req.params.id, nodeIndex, choice, JSON.stringify(branch), now()]
  );

  res.json(branch);
});

app.post('/api/adventures/:id/consistency', async (req, res) => {
  const adventure = await dbp.get('SELECT * FROM adventures WHERE id = ?', [req.params.id]);
  if (!adventure) return res.status(404).json({ error: '未找到冒险。' });
  const skeleton = JSON.parse(adventure.skeleton_json);
  const branchRows = await dbp.all('SELECT content FROM branches WHERE adventure_id = ?', [req.params.id]);
  const branches = branchRows.map(row => JSON.parse(row.content));
  const result = consistencyCheck(skeleton, branches);
  res.json({ warnings: result });
});

app.get('/api/share/:shareId', async (req, res) => {
  const adventure = await dbp.get('SELECT * FROM adventures WHERE share_id = ?', [req.params.shareId]);
  if (!adventure) return res.status(404).json({ error: '未找到分享内容。' });
  const skeleton = JSON.parse(adventure.skeleton_json);
  const branches = await dbp.all('SELECT content FROM branches WHERE adventure_id = ?', [adventure.id]);
  const players = await dbp.all('SELECT nickname, joined_at FROM room_players WHERE adventure_id = ? ORDER BY id ASC', [adventure.id]);
  res.json({
    id: adventure.id,
    title: adventure.title,
    coverUrl: adventure.cover_path,
    roomCode: adventure.room_code,
    skeleton,
    players,
    branches: branches.map(row => JSON.parse(row.content))
  });
});

app.post('/api/rooms/join', async (req, res) => {
  const code = String(req.body.roomCode || '').trim().toUpperCase();
  const nickname = String(req.body.nickname || '').trim();
  if (!code) return res.status(400).json({ error: 'roomCode 不能为空。' });
  if (!nickname) return res.status(400).json({ error: 'nickname 不能为空。' });

  const adventure = await dbp.get('SELECT id, title, share_id, room_code FROM adventures WHERE room_code = ?', [code]);
  if (!adventure) return res.status(404).json({ error: '房间不存在。' });

  await dbp.run(
    `INSERT OR IGNORE INTO room_players (adventure_id, nickname, joined_at) VALUES (?, ?, ?)`,
    [adventure.id, nickname, now()]
  );

  const players = await dbp.all('SELECT nickname, joined_at FROM room_players WHERE adventure_id = ? ORDER BY id ASC', [adventure.id]);
  res.json({
    adventureId: adventure.id,
    title: adventure.title,
    roomCode: adventure.room_code,
    shareId: adventure.share_id,
    players
  });
});

app.get('/share/:shareId', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'share.html'));
});

app.listen(PORT, () => {
  console.log(`Dream2Dungeon MVP running at http://localhost:${PORT}`);
});

