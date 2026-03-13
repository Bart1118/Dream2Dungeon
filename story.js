import crypto from 'node:crypto';

function hashSeed(seed) {
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function rngFromSeed(seed) {
  const hex = hashSeed(seed);
  let idx = 0;
  return () => {
    const slice = hex.slice(idx, idx + 8);
    idx = (idx + 8) % (hex.length - 8);
    return parseInt(slice, 16) / 0xffffffff;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function pickMany(rng, arr, count) {
  const copy = [...arr];
  const out = [];
  while (out.length < count && copy.length) {
    const i = Math.floor(rng() * copy.length);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}

export function generateSkeleton({ title, inputText, seed }) {
  const rng = rngFromSeed(seed);

  const worldTypes = [
    '漂浮城邦与地脉遗迹并存的世界',
    '被洪水切割的群岛文明',
    '蒸汽与符文交织的边境大陆',
    '沙海与星门并存的失落王国',
    '巨树之上建立的空中群落'
  ];
  const themes = [
    '旧秩序崩塌后的新契约',
    '记忆与身份的争夺',
    '守护与背叛',
    '权力与信仰的裂缝',
    '探索与代价'
  ];
  const roles = [
    '流亡骑士',
    '地脉学者',
    '拾荒技师',
    '星门守望者',
    '盗火祭司',
    '游牧向导',
    '潜影密探'
  ];
  const names = ['林岚', '阿澜', '伊芙', '凯尔', '穆恩', '若伊', '夏至'];
  const locations = ['裂谷港', '风暴塔', '沉眠地窟', '镜湖营地', '黑曜驿站', '月落神殿'];
  const conflicts = ['资源枯竭', '势力冲突', '时间异常', '禁忌觉醒', '失控的守卫'];
  const objectives = ['找回失落的核心', '护送关键人物', '解开古老契约', '夺回被窃的火种', '关闭失控的门户'];

  const world = {
    summary: pick(rng, worldTypes),
    theme: pick(rng, themes),
    rules: [
      '地脉能量会放大情绪，影响现实。',
      '遗迹中的旧语会触发机关。',
      '星门每次开启只能维持一炷香。'
    ]
  };

  const characterCount = 3 + Math.floor(rng() * 3);
  const chosenRoles = pickMany(rng, roles, characterCount);
  const chosenNames = pickMany(rng, names, characterCount);
  const characters = chosenRoles.map((role, i) => ({
    name: chosenNames[i],
    role,
    desire: pick(rng, ['救赎', '真相', '归属', '力量', '自由']),
    secret: pick(rng, ['背负旧罪', '掌握禁钥', '与敌同源', '被契约束缚'])
  }));

  const act1 = {
    title: '第一幕：引子与承诺',
    beats: [
      `在${pick(rng, locations)}，队伍被卷入${pick(rng, conflicts)}。`,
      `他们立下目标：${pick(rng, objectives)}。`
    ]
  };
  const act2 = {
    title: '第二幕：迷失与代价',
    beats: [
      `深入${pick(rng, locations)}，旧规则失效。`,
      `角色的秘密开始暴露，关系紧张。`
    ]
  };
  const act3 = {
    title: '第三幕：抉择与回响',
    beats: [
      `在${pick(rng, locations)}迎来最终对峙。`,
      `新的契约被建立，世界被重写。`
    ]
  };

  const nodeCount = 5 + Math.floor(rng() * 4);
  const nodes = Array.from({ length: nodeCount }).map((_, idx) => {
    const location = pick(rng, locations);
    const character = pick(rng, characters).name;
    return {
      index: idx + 1,
      title: `节点 ${idx + 1}`,
      location,
      focusCharacter: character,
      goal: pick(rng, objectives),
      obstacle: pick(rng, conflicts),
      hook: `${character}在${location}发现关键线索。`
    };
  });

  return {
    title: title || '未命名冒险',
    inputText,
    world,
    characters,
    threeActs: [act1, act2, act3],
    nodes
  };
}

export function generateBranch({ skeleton, nodeIndex, choice, seed }) {
  const rng = rngFromSeed(`${seed}-${nodeIndex}-${choice}`);
  const node = skeleton.nodes[nodeIndex];
  const outcomes = {
    A: '大胆推进',
    B: '谨慎试探',
    C: '寻求旁路'
  };
  const consequence = pick(rng, [
    '引发新的势力关注',
    '打开隐藏通道',
    '牺牲了时间优势',
    '获得了盟友协助',
    '触发了古老警报'
  ]);
  return {
    nodeIndex: nodeIndex + 1,
    choice,
    label: outcomes[choice] || '未知选择',
    summary: `${node.hook} 他们选择${outcomes[choice] || choice}，结果${consequence}。`,
    nextGoal: pick(rng, [
      '夺回失落的钥石',
      '护送盟友撤离',
      '解锁地脉节点',
      '揭开真正的叛徒'
    ])
  };
}

export function consistencyCheck(skeleton, branches = []) {
  const warnings = [];
  const characters = skeleton.characters.map(c => c.name);
  const worldKeywords = [skeleton.world.summary, skeleton.world.theme];

  skeleton.nodes.forEach((node, idx) => {
    const hasChar = characters.some(name => node.hook.includes(name) || node.goal.includes(name));
    if (!hasChar) warnings.push(`节点 ${idx + 1} 缺少核心角色出现。`);
  });

  const seenPairs = new Set();
  for (const b of branches) {
    const key = `${b.nodeIndex}-${b.choice}`;
    if (seenPairs.has(key)) warnings.push(`分支重复：节点${b.nodeIndex} 选择${b.choice} 被重复写入。`);
    seenPairs.add(key);

    const hasKnownGoal = skeleton.nodes.some(n => (b.nextGoal || '').includes(n.goal.split('、')[0] || n.goal));
    if (!hasKnownGoal) warnings.push(`分支节点${b.nodeIndex} 的下一目标可能脱离主线：${b.nextGoal}`);
  }

  const uncoveredNodes = skeleton.nodes
    .filter((_, idx) => !branches.some(b => Number(b.nodeIndex) === idx + 1 || Number(b.nodeIndex) === idx))
    .map((n) => n.index);
  if (uncoveredNodes.length > 0) {
    warnings.push(`未探索节点：${uncoveredNodes.join(', ')}（可继续推进形成完整战报）`);
  }

  const branchText = branches.map(b => b.summary || '').join(' ');
  worldKeywords.forEach((kw) => {
    if (kw && !branchText.includes(kw) && !skeleton.inputText.includes(kw)) {
      warnings.push(`世界观关键描述“${kw}”在分支推进中未被呼应。`);
    }
  });

  if (warnings.length === 0) {
    warnings.push('一致性检查通过：未发现明显冲突。');
  }

  return warnings;
}

export function generatePixelCoverSvg({ title, seed }) {
  const rng = rngFromSeed(seed);
  const size = 16;
  const pixel = 16;
  const width = size * pixel;
  const height = size * pixel;
  const palette = ['#0f1a2b', '#2b3a55', '#475b7a', '#7895b2', '#f2d492', '#c95b5b'];

  let rects = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (rng() > 0.35) continue;
      const color = palette[Math.floor(rng() * palette.length)];
      rects += `<rect x="${x * pixel}" y="${y * pixel}" width="${pixel}" height="${pixel}" fill="${color}"/>`;
    }
  }

  const safeTitle = (title || '冒险').slice(0, 10);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#0b0f1a"/>
  ${rects}
  <rect x="0" y="${height - 48}" width="100%" height="48" fill="rgba(0,0,0,0.55)"/>
  <text x="${width / 2}" y="${height - 18}" text-anchor="middle" font-family="monospace" font-size="18" fill="#f5f5f5">${safeTitle}</text>
</svg>`;
}
