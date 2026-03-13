const titleEl = document.getElementById('shareTitle');
const coverEl = document.getElementById('shareCover');
const worldEl = document.getElementById('shareWorld');
const charactersEl = document.getElementById('shareCharacters');
const actsEl = document.getElementById('shareActs');
const nodesEl = document.getElementById('shareNodes');
const branchesEl = document.getElementById('shareBranches');
const shareRoom = document.getElementById('shareRoom');
const sharePlayers = document.getElementById('sharePlayers');

const shareId = window.location.pathname.split('/').pop();

async function load() {
  const res = await fetch(`/api/share/${shareId}`);
  if (!res.ok) {
    titleEl.textContent = '分享内容不存在';
    return;
  }
  const data = await res.json();
  titleEl.textContent = data.title;
  if (data.coverUrl) {
    coverEl.src = data.coverUrl;
    coverEl.classList.remove('hidden');
  } else {
    coverEl.classList.add('hidden');
  }

  shareRoom.textContent = data.roomCode ? `房间码：${data.roomCode}` : '房间码：未生成';
  const playerNames = data.players.map(p => p.nickname).join('、');
  sharePlayers.textContent = playerNames ? `已加入：${playerNames}` : '当前暂无队友加入。';

  const world = data.skeleton.world;
  worldEl.innerHTML = `
    <div class="list-card">
      <h3>世界观</h3>
      <p>${world.summary || '暂无世界观描述。'}</p>
      <p class="muted">主题：${world.theme || '待补充'}</p>
    </div>
  `;

  charactersEl.innerHTML = '<h3>角色</h3>';
  const ul = document.createElement('ul');
  if (data.skeleton.characters.length === 0) {
    const li = document.createElement('li');
    li.textContent = '暂无角色信息。';
    ul.appendChild(li);
  } else {
    data.skeleton.characters.forEach(c => {
      const li = document.createElement('li');
      li.textContent = `${c.name}｜${c.role}｜欲望：${c.desire}｜秘密：${c.secret}`;
      ul.appendChild(li);
    });
  }
  charactersEl.appendChild(ul);

  actsEl.innerHTML = '<h3>三幕结构</h3>';
  if (data.skeleton.threeActs.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = '暂无三幕结构。';
    actsEl.appendChild(empty);
  } else {
    data.skeleton.threeActs.forEach(act => {
      const div = document.createElement('div');
      div.className = 'act';
      div.innerHTML = `<strong>${act.title}</strong><ul>${act.beats.map(b => `<li>${b}</li>`).join('')}</ul>`;
      actsEl.appendChild(div);
    });
  }

  nodesEl.innerHTML = '<h3>节点</h3>';
  if (data.skeleton.nodes.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = '暂无节点内容。';
    nodesEl.appendChild(empty);
  } else {
    data.skeleton.nodes.forEach(node => {
      const div = document.createElement('div');
      div.className = 'node';
      div.innerHTML = `<strong>${node.title}</strong><p>${node.hook}</p><p class="muted">目标：${node.goal}｜阻碍：${node.obstacle}</p>`;
      nodesEl.appendChild(div);
    });
  }

  branchesEl.innerHTML = '';
  if (data.branches.length === 0) {
    branchesEl.innerHTML = '<div class="empty-state">暂无分支推进记录。</div>';
  } else {
    data.branches.forEach(branch => {
      const div = document.createElement('div');
      div.className = 'branch';
      div.textContent = `节点 ${branch.nodeIndex} / ${branch.choice}：${branch.summary} 下一目标：${branch.nextGoal}`;
      branchesEl.appendChild(div);
    });
  }
}

load();
