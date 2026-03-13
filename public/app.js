const form = document.getElementById('createForm');
const joinForm = document.getElementById('joinForm');
const joinResult = document.getElementById('joinResult');
const errorEl = document.getElementById('createError');
const section = document.getElementById('adventureSection');
const titleEl = document.getElementById('adventureTitle');
const shareEl = document.getElementById('shareLink');
const coverImg = document.getElementById('coverImg');
const worldSummary = document.getElementById('worldSummary');
const worldTheme = document.getElementById('worldTheme');
const worldRules = document.getElementById('worldRules');
const characters = document.getElementById('characters');
const acts = document.getElementById('acts');
const nodes = document.getElementById('nodes');
const checkBtn = document.getElementById('checkBtn');
const checkResult = document.getElementById('checkResult');

let currentAdventure = null;

joinForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  joinResult.textContent = '';
  const fd = new FormData(joinForm);
  const roomCode = String(fd.get('roomCode') || '').trim().toUpperCase();
  const nickname = String(fd.get('nickname') || '').trim();
  if (!roomCode || !nickname) {
    joinResult.textContent = '请输入房间码和昵称。';
    return;
  }
  const res = await fetch('/api/rooms/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomCode, nickname })
  });
  const data = await res.json();
  if (!res.ok) {
    joinResult.textContent = data.error || '加入失败';
    return;
  }
  joinResult.innerHTML = `已加入 <strong>${data.roomCode}</strong>，队友：${data.players.map(p => p.nickname).join('、')}。<a href="/share/${data.shareId}" target="_blank">打开分享页</a>`;
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.textContent = '';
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
    errorEl.textContent = err.message;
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
  shareEl.innerHTML = `分享链接：<a href="/share/${data.shareId}" target="_blank">/share/${data.shareId}</a> ｜ 房间码：<strong>${data.roomCode || '-'}</strong>`;

  worldSummary.textContent = data.skeleton.world.summary;
  worldTheme.textContent = `主题：${data.skeleton.world.theme}`;
  worldRules.innerHTML = '';
  data.skeleton.world.rules.forEach(rule => {
    const li = document.createElement('li');
    li.textContent = rule;
    worldRules.appendChild(li);
  });

  characters.innerHTML = '';
  data.skeleton.characters.forEach(c => {
    const li = document.createElement('li');
    li.textContent = `${c.name}｜${c.role}｜欲望：${c.desire}｜秘密：${c.secret}`;
    characters.appendChild(li);
  });

  acts.innerHTML = '';
  data.skeleton.threeActs.forEach(act => {
    const div = document.createElement('div');
    div.className = 'act';
    div.innerHTML = `<strong>${act.title}</strong><ul>${act.beats.map(b => `<li>${b}</li>`).join('')}</ul>`;
    acts.appendChild(div);
  });

  nodes.innerHTML = '';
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
        <button data-choice="A" data-index="${index}">A</button>
        <button data-choice="B" data-index="${index}">B</button>
        <button data-choice="C" data-index="${index}">C</button>
      </div>
      <div class="branch" id="branch-${index}"></div>
    `;
    nodes.appendChild(div);
  });

  nodes.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', handleBranch);
  });

  checkResult.textContent = '';
}

async function handleBranch(e) {
  const choice = e.target.dataset.choice;
  const index = Number(e.target.dataset.index);
  if (!currentAdventure) return;

  const res = await fetch(`/api/adventures/${currentAdventure.id}/branches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nodeIndex: index, choice })
  });
  const data = await res.json();
  const branchEl = document.getElementById(`branch-${index}`);
  branchEl.textContent = `${data.label}：${data.summary} 下一目标：${data.nextGoal}`;
}

checkBtn.addEventListener('click', async () => {
  if (!currentAdventure) return;
  const res = await fetch(`/api/adventures/${currentAdventure.id}/consistency`, { method: 'POST' });
  const data = await res.json();
  checkResult.innerHTML = data.warnings.map(w => `<div>${w}</div>`).join('');
});
