const form = document.getElementById('createForm');
const joinForm = document.getElementById('joinForm');
const joinResult = document.getElementById('joinResult');
const errorEl = document.getElementById('createError');
const section = document.getElementById('adventureSection');
const titleEl = document.getElementById('adventureTitle');
const shareEl = document.getElementById('shareLink');
const roomBadge = document.getElementById('roomBadge');
const coverImg = document.getElementById('coverImg');
const worldSummary = document.getElementById('worldSummary');
const worldTheme = document.getElementById('worldTheme');
const worldRules = document.getElementById('worldRules');
const characters = document.getElementById('characters');
const acts = document.getElementById('acts');
const actsEmpty = document.getElementById('actsEmpty');
const nodes = document.getElementById('nodes');
const nodesEmpty = document.getElementById('nodesEmpty');
const checkBtn = document.getElementById('checkBtn');
const checkResult = document.getElementById('checkResult');

let currentAdventure = null;

function setStatus(el, message, type) {
  if (!el) return;
  el.textContent = message;
  el.classList.remove('success', 'error');
  if (type) el.classList.add(type);
}

joinForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  setStatus(joinResult, '正在加入房间，请稍候…');
  const fd = new FormData(joinForm);
  const roomCode = String(fd.get('roomCode') || '').trim().toUpperCase();
  const nickname = String(fd.get('nickname') || '').trim();
  if (!roomCode || !nickname) {
    setStatus(joinResult, '请输入房间码和昵称。', 'error');
    return;
  }

  try {
    const res = await fetch('/api/rooms/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode, nickname })
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(joinResult, data.error || '加入失败', 'error');
      return;
    }
    const players = data.players.map(p => p.nickname).join('、') || '暂无';
    joinResult.classList.add('success');
    joinResult.innerHTML = `已加入 <strong>${data.roomCode}</strong>，队友：${players}。<a href="/share/${data.shareId}" target="_blank">打开分享页</a>`;
  } catch (err) {
    setStatus(joinResult, '网络异常，请稍后重试。', 'error');
  }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.textContent = '';
  errorEl.classList.remove('success');
  const formData = new FormData(form);

  try {
    const res = await fetch('/api/adventures', {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || '创建失败');
    }
    const data = await res.json();
    currentAdventure = data;
    renderAdventure(data);
  } catch (err) {
    setStatus(errorEl, err.message, 'error');
  }
});

function renderAdventure(data) {
  section.classList.remove('hidden');
  titleEl.textContent = data.skeleton.title;
  if (data.coverUrl) {
    coverImg.src = data.coverUrl;
    coverImg.classList.remove('hidden');
  } else {
    coverImg.classList.add('hidden');
  }

  shareEl.innerHTML = `分享链接：<a href="/share/${data.shareId}" target="_blank">/share/${data.shareId}</a>`;
  roomBadge.textContent = data.roomCode ? `房间码：${data.roomCode}` : '房间码：待生成';

  worldSummary.textContent = data.skeleton.world.summary || '暂无世界观描述。';
  worldTheme.textContent = `主题：${data.skeleton.world.theme || '待补充'}`;
  worldRules.innerHTML = '';
  if (data.skeleton.world.rules.length === 0) {
    const li = document.createElement('li');
    li.textContent = '暂无规则，请在冒险文本中补充约束。';
    worldRules.appendChild(li);
  } else {
    data.skeleton.world.rules.forEach(rule => {
      const li = document.createElement('li');
      li.textContent = rule;
      worldRules.appendChild(li);
    });
  }

  characters.innerHTML = '';
  if (data.skeleton.characters.length === 0) {
    const li = document.createElement('li');
    li.textContent = '暂无角色，请增加人物线索。';
    characters.appendChild(li);
  } else {
    data.skeleton.characters.forEach(c => {
      const li = document.createElement('li');
      li.textContent = `${c.name}｜${c.role}｜欲望：${c.desire}｜秘密：${c.secret}`;
      characters.appendChild(li);
    });
  }

  acts.innerHTML = '';
  if (data.skeleton.threeActs.length === 0) {
    actsEmpty.classList.remove('hidden');
  } else {
    actsEmpty.classList.add('hidden');
    data.skeleton.threeActs.forEach(act => {
      const div = document.createElement('div');
      div.className = 'act';
      div.innerHTML = `<strong>${act.title}</strong><ul>${act.beats.map(b => `<li>${b}</li>`).join('')}</ul>`;
      acts.appendChild(div);
    });
  }

  nodes.innerHTML = '';
  if (data.skeleton.nodes.length === 0) {
    nodesEmpty.classList.remove('hidden');
  } else {
    nodesEmpty.classList.add('hidden');
    data.skeleton.nodes.forEach((node, index) => {
      const div = document.createElement('div');
      div.className = 'node';
      div.innerHTML = `
        <div>
          <strong>${node.title}</strong>
          <p>${node.hook}</p>
          <p class="muted">目标：${node.goal}｜阻碍：${node.obstacle}</p>
        </div>
        <div class="choices">
          <button class="btn-pill" data-choice="A" data-index="${index}">A 选择</button>
          <button class="btn-pill" data-choice="B" data-index="${index}">B 选择</button>
          <button class="btn-pill" data-choice="C" data-index="${index}">C 选择</button>
        </div>
        <div class="branch status" id="branch-${index}">等待选择分支。</div>
      `;
      nodes.appendChild(div);
    });
  }

  nodes.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', handleBranch);
  });

  setStatus(checkResult, '尚未执行一致性检查。');
}

async function handleBranch(e) {
  const choice = e.target.dataset.choice;
  const index = Number(e.target.dataset.index);
  if (!currentAdventure) return;

  const branchEl = document.getElementById(`branch-${index}`);
  setStatus(branchEl, '正在生成分支结果…');

  try {
    const res = await fetch(`/api/adventures/${currentAdventure.id}/branches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nodeIndex: index, choice })
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(branchEl, data.error || '生成失败', 'error');
      return;
    }
    setStatus(branchEl, `${data.label}：${data.summary} 下一目标：${data.nextGoal}`, 'success');
  } catch (err) {
    setStatus(branchEl, '网络异常，请稍后重试。', 'error');
  }
}

checkBtn.addEventListener('click', async () => {
  if (!currentAdventure) return;
  setStatus(checkResult, '正在执行一致性检查…');
  try {
    const res = await fetch(`/api/adventures/${currentAdventure.id}/consistency`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setStatus(checkResult, data.error || '检查失败', 'error');
      return;
    }
    if (data.warnings.length === 0) {
      setStatus(checkResult, '未发现一致性问题。', 'success');
      return;
    }
    checkResult.classList.remove('success', 'error');
    checkResult.innerHTML = data.warnings.map(w => `<div>${w}</div>`).join('');
  } catch (err) {
    setStatus(checkResult, '网络异常，请稍后重试。', 'error');
  }
});
