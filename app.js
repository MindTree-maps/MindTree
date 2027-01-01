'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const STORAGE_KEY = 'mindtree_v11';
const THEME_KEY = 'mindtree_theme';
const NODE_WIDTH = 174;
const X_GAP = 88;
const Y_GAP = 25;
const ROOT_GAP = 48;
const COLORS = ['violet', 'teal', 'amber', 'rose', 'blue'];
const BRANCH_COLORS = ['#8f82e5', '#55a79a', '#c49a5c', '#b77a9b', '#6999bd'];
const NODE_TYPES = { idea: 'IDEIA', concept: 'CONCEITO', question: 'PERGUNTA', example: 'EXEMPLO', task: 'TAREFA', reference: 'REFERÊNCIA' };
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  layout: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M9 4v16M9 9h11.5"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  sync: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3M21 16v3a2 2 0 0 1-2 2h-3"/><path d="M8 8h8v8H8z"/>',
  'corner-down-right': '<path d="M7 4v7a4 4 0 0 0 4 4h7M14 11l4 4-4 4"/>',
  sibling: '<path d="M5 5v14M5 9h8M5 15h8M13 9l3-3 3 3M13 15l3 3 3-3"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  cursor: '<path d="m5 3 14 9-7 1-3 7z"/>',
  nodes: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-2h12v2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  'arrow-left': '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  'arrow-up-right': '<path d="M7 17 17 7M7 7h10v10"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/>',
  map: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M9 4v16M15 4v16"/>'
};

function iconMarkup(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.nodes}</svg>`;
}

function mountIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    el.innerHTML = iconMarkup(el.dataset.icon);
  });
}

const makeId = () => Math.random().toString(36).slice(2, 10);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

function starterMap() {
  const root = 'root';
  return {
    id: makeId(),
    title: 'Meu primeiro mapa',
    layout: 'right',
    nodes: [
      { id: root, parent: null, title: 'Meu primeiro mapa', type: 'idea', color: 'violet', collapsed: false },
      { id: 'plan', parent: root, title: 'Planejamento', type: 'idea', color: 'teal', collapsed: false },
      { id: 'ideas', parent: root, title: 'Ideias', type: 'idea', color: 'amber', collapsed: false },
      { id: 'research', parent: 'plan', title: 'Pesquisa', type: 'idea', color: 'rose', collapsed: false }
    ],
    updated: Date.now()
  };
}

let maps = [];
let activeMapId = null;
let selectedId = null;
let scale = 1;
let dragState = null;
let pendingNodeId = null;
let toastTimer = null;
let saveTimer = null;
let undoStack = [];
let redoStack = [];
let snapshot = '';
let lastHistoryTime = 0;
let suppressClickUntil = 0;
let focusModeNodeId = null;
let minimapVisible = true;
let minimapTransform = null;
let minimapDragging = false;
let searchActiveIndex = -1;

function currentMap() {
  return maps.find(map => map.id === activeMapId) || maps[0];
}

function currentNode(nodeId = selectedId) {
  return currentMap()?.nodes.find(node => node.id === nodeId) || null;
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function setSaveStatus(state) {
  const status = $('#saveStatus');
  status.classList.toggle('saving', state === 'saving');
  status.innerHTML = `<i></i> ${state === 'saving' ? 'Salvando…' : 'Salvo'}`;
}

function saveNow() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(maps));
    setSaveStatus('saved');
  } catch (error) {
    setSaveStatus('saved');
    showToast('Não foi possível salvar. Verifique o espaço do navegador.');
  }
}

function rememberChange() {
  const next = JSON.stringify(maps);
  if (next === snapshot) return;
  const typing = document.activeElement?.matches('input');
  if (snapshot && !(typing && Date.now() - lastHistoryTime < 900)) {
    undoStack.push(snapshot);
    if (undoStack.length > 60) undoStack.shift();
  }
  redoStack = [];
  snapshot = next;
  lastHistoryTime = Date.now();
}

function markChanged() {
  rememberChange();
  setSaveStatus('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 320);
}

function restoreSnapshot(sourceStack, targetStack) {
  if (!sourceStack.length) {
    showToast(sourceStack === undoStack ? 'Não há alterações para desfazer.' : 'Não há alterações para refazer.');
    return;
  }
  targetStack.push(snapshot);
  snapshot = sourceStack.pop();
  try {
    maps = JSON.parse(snapshot);
  } catch {
    showToast('Não foi possível restaurar esta alteração.');
    return;
  }
  if (!maps.some(map => map.id === activeMapId)) activeMapId = maps[0]?.id;
  selectedId = null;
  saveNow();
  render();
}

function undo() { restoreSnapshot(undoStack, redoStack); }
function redo() { restoreSnapshot(redoStack, undoStack); }

function normalizeMaps() {
  maps.forEach(map => {
    if (!Array.isArray(map.nodes)) map.nodes = [];
    if (!map.layout) map.layout = 'right';
    map.nodes.forEach(node => {
      node.title = typeof node.title === 'string' ? node.title : '';
      if (!COLORS.includes(node.color)) node.color = 'violet';
      node.collapsed = Boolean(node.collapsed);
      if (!Object.prototype.hasOwnProperty.call(NODE_TYPES, node.type)) node.type = 'idea';
      // A descrição antiga não é mais exibida. Mantemos os dados antigos no armazenamento
      // para evitar perda definitiva caso o usuário ainda queira recuperá-los.
    });
  });
}

function childrenOf(nodeId, nodes = currentMap().nodes) {
  return nodes.filter(node => node.parent === nodeId);
}

function descendantsOf(nodeId, nodes = currentMap().nodes) {
  const result = [];
  const walk = parentId => {
    nodes.filter(node => node.parent === parentId).forEach(node => {
      result.push(node.id);
      walk(node.id);
    });
  };
  walk(nodeId);
  return result;
}

function visibleNodes() {
  const map = currentMap();
  if (focusModeNodeId && !map.nodes.some(node => node.id === focusModeNodeId)) focusModeNodeId = null;
  const allowed = focusModeNodeId
    ? new Set([focusModeNodeId, ...descendantsOf(focusModeNodeId, map.nodes)])
    : null;
  const hidden = new Set();
  map.nodes.forEach(node => {
    if (node.collapsed) descendantsOf(node.id, map.nodes).forEach(id => hidden.add(id));
  });
  return map.nodes.filter(node => (!allowed || allowed.has(node.id)) && !hidden.has(node.id));
}

function branchColor(node) {
  const nodes = currentMap().nodes;
  let branch = node;
  let parent = nodes.find(item => item.id === branch.parent);
  while (parent && parent.parent) {
    branch = parent;
    parent = nodes.find(item => item.id === branch.parent);
  }
  const siblings = nodes.filter(item => item.parent === branch.parent);
  const index = Math.max(0, siblings.findIndex(item => item.id === branch.id));
  return BRANCH_COLORS[index % BRANCH_COLORS.length];
}

function buildChildrenIndex(nodes) {
  const index = new Map();
  nodes.forEach(node => {
    if (!index.has(node.parent)) index.set(node.parent, []);
    index.get(node.parent).push(node);
  });
  return index;
}

function layoutRight(nodes, heights) {
  const children = buildChildrenIndex(nodes);
  const present = new Set(nodes.map(node => node.id));
  const roots = nodes.filter(node => !node.parent || !present.has(node.parent));
  const subtree = new Map();
  const groupHeight = list => list.reduce((sum, node) => sum + subtree.get(node.id), 0) + Y_GAP * Math.max(0, list.length - 1);

  function measure(node) {
    const kids = children.get(node.id) || [];
    kids.forEach(measure);
    subtree.set(node.id, Math.max(heights.get(node.id), groupHeight(kids)));
  }

  function place(node, depth, top) {
    const kids = children.get(node.id) || [];
    const blockHeight = subtree.get(node.id);
    const ownHeight = heights.get(node.id);
    if (!kids.length) {
      node.x = 35 + depth * (NODE_WIDTH + X_GAP);
      node.y = top + (blockHeight - ownHeight) / 2;
      return;
    }
    const totalKids = groupHeight(kids);
    let y = top + (blockHeight - totalKids) / 2;
    kids.forEach(child => {
      place(child, depth + 1, y);
      y += subtree.get(child.id) + Y_GAP;
    });
    const first = kids[0];
    const last = kids[kids.length - 1];
    const center = (first.y + heights.get(first.id) / 2 + last.y + heights.get(last.id) / 2) / 2;
    node.x = 35 + depth * (NODE_WIDTH + X_GAP);
    node.y = Math.max(top, center - ownHeight / 2);
  }

  let cursorY = 35;
  roots.forEach(root => {
    measure(root);
    place(root, 0, cursorY);
    cursorY += subtree.get(root.id) + ROOT_GAP;
  });
}

function layoutDown(nodes, heights) {
  const children = buildChildrenIndex(nodes);
  const present = new Set(nodes.map(node => node.id));
  const roots = nodes.filter(node => !node.parent || !present.has(node.parent));
  const widths = new Map();
  const levelHeights = [];
  const gapX = 28;
  const gapY = 80;
  const totalWidth = list => list.reduce((sum, node) => sum + widths.get(node.id), 0) + gapX * Math.max(0, list.length - 1);

  function measure(node, depth) {
    const kids = children.get(node.id) || [];
    kids.forEach(child => measure(child, depth + 1));
    widths.set(node.id, Math.max(NODE_WIDTH, totalWidth(kids)));
    levelHeights[depth] = Math.max(levelHeights[depth] || 0, heights.get(node.id));
  }

  function place(node, depth, left) {
    const kids = children.get(node.id) || [];
    node.x = left + (widths.get(node.id) - NODE_WIDTH) / 2;
    node.y = 35 + levelHeights.slice(0, depth).reduce((sum, height) => sum + height + gapY, 0);
    let childLeft = left + (widths.get(node.id) - totalWidth(kids)) / 2;
    kids.forEach(child => {
      place(child, depth + 1, childLeft);
      childLeft += widths.get(child.id) + gapX;
    });
  }

  let left = 35;
  roots.forEach(root => {
    measure(root, 0);
    place(root, 0, left);
    left += widths.get(root.id) + gapX * 2;
  });
}

function layoutRadial(nodes, heights) {
  const children = buildChildrenIndex(nodes);
  const present = new Set(nodes.map(node => node.id));
  const roots = nodes.filter(node => !node.parent || !present.has(node.parent));
  const leaves = node => {
    const kids = children.get(node.id) || [];
    return kids.length ? kids.reduce((sum, child) => sum + leaves(child), 0) : 1;
  };
  const placed = [];
  const centerX = 560;
  const centerY = Math.max(250, nodes.length * 14);
  const radialGap = 215;

  function spread(list, depth, start, end, parent = null) {
    const total = list.reduce((sum, node) => sum + leaves(node), 0) || 1;
    let cursor = start;
    list.forEach(node => {
      const angleSize = (end - start) * leaves(node) / total;
      const angle = cursor + angleSize / 2;
      const radius = depth === 0 ? 0 : radialGap * depth;
      node.x = centerX + radius * Math.cos(angle) - NODE_WIDTH / 2;
      node.y = centerY + radius * Math.sin(angle) - heights.get(node.id) / 2;
      placed.push(node);
      spread(children.get(node.id) || [], depth + 1, cursor, cursor + angleSize, node);
      cursor += angleSize;
    });
  }

  if (roots.length === 1) {
    const root = roots[0];
    root.x = centerX - NODE_WIDTH / 2;
    root.y = centerY - heights.get(root.id) / 2;
    placed.push(root);
    const kids = children.get(root.id) || [];
    if (kids.length) spread(kids, 1, -Math.PI, Math.PI, root);
  } else {
    spread(roots, 1, -Math.PI, Math.PI);
  }
  // Pequenas correções evitam encostar blocos no mesmo nível.
  const minX = Math.min(...nodes.map(node => node.x));
  const minY = Math.min(...nodes.map(node => node.y));
  nodes.forEach(node => { node.x += Math.max(35, 35 - minX); node.y += Math.max(35, 35 - minY); });
}

function renderMapList() {
  $('#mapList').innerHTML = maps.map(map => `
    <button class="map-item ${map.id === activeMapId ? 'active' : ''}" data-map-id="${escapeHTML(map.id)}">
      <span class="map-dot"></span><span>${escapeHTML(map.title || 'Mapa sem título')}</span>
    </button>
  `).join('');
  $$('.map-item').forEach(button => {
    button.addEventListener('click', () => {
      activeMapId = button.dataset.mapId;
      selectedId = null;
      focusModeNodeId = null;
      render();
      $('#sidebar').classList.remove('open');
    });
  });
}

function render() {
  const map = currentMap();
  if (!map) return;
  $('#canvas').scrollLeft = 0;
  $('#canvas').scrollTop = 0;
  $('#mapTitle').value = map.title || '';
  $('#crumbTitle').textContent = map.title || 'Mapa sem título';
  $('#layoutSelect').value = map.layout || 'right';
  renderMapList();
  renderTree();
  renderInspector();
}

function renderTree() {
  const map = currentMap();
  const nodes = visibleNodes();
  const canvas = $('#canvas');
  const layer = $('#treeLayer');
  const space = $('#treeSpace');
  const svg = $('#edges');
  const scrollLeft = canvas.scrollLeft;
  const scrollTop = canvas.scrollTop;
  const heights = new Map();
  const elements = new Map();

  layer.querySelectorAll('.tree-node, .node-menu').forEach(element => element.remove());
  svg.innerHTML = '';

  nodes.forEach(node => {
    const element = document.createElement('div');
    const nodeType = NODE_TYPES[node.type] ? node.type : 'idea';
    element.className = `tree-node type-${nodeType}${node.id === selectedId ? ' selected' : ''}${!node.parent ? ' root' : ''}`;
    element.dataset.id = node.id;
    element.dataset.color = node.color || 'violet';
    element.innerHTML = `
      <span class="node-tag">${NODE_TYPES[nodeType]}</span>
      <span class="node-title">${escapeHTML(node.title || 'Sem título')}</span>
      ${childrenOf(node.id, map.nodes).length ? `<button class="node-collapse" type="button" title="Recolher ou expandir" aria-label="Recolher ou expandir">${node.collapsed ? '+' : '−'}</button>` : ''}
    `;
    element.addEventListener('click', event => {
      if (Date.now() < suppressClickUntil) return;
      if (event.target.closest('.node-collapse')) {
        node.collapsed = !node.collapsed;
        markChanged();
        renderTree();
        return;
      }
      selectedId = node.id;
      renderTree();
      renderInspector();
    });
    element.addEventListener('pointerdown', event => startNodeDrag(event, node.id));
    decorateNode(element, node);
    layer.append(element);
    elements.set(node.id, element);
  });

  nodes.forEach(node => heights.set(node.id, Math.max(58, elements.get(node.id).offsetHeight)));
  const mode = map.layout || 'right';
  if (mode === 'down') layoutDown(nodes, heights);
  else if (mode === 'radial') layoutRadial(nodes, heights);
  else layoutRight(nodes, heights);

  let maxX = 0;
  let maxY = 0;
  nodes.forEach(node => {
    const element = elements.get(node.id);
    element.style.left = `${node.x}px`;
    element.style.top = `${node.y}px`;
    maxX = Math.max(maxX, node.x + NODE_WIDTH + 55);
    maxY = Math.max(maxY, node.y + heights.get(node.id) + 55);
  });

  svg.setAttribute('width', maxX);
  svg.setAttribute('height', maxY);
  svg.style.width = `${maxX}px`;
  svg.style.height = `${maxY}px`;
  nodes.forEach(node => {
    const parent = nodes.find(item => item.id === node.parent);
    if (!parent) return;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    let d;
    if (mode === 'down') {
      const x1 = parent.x + NODE_WIDTH / 2;
      const y1 = parent.y + heights.get(parent.id);
      const x2 = node.x + NODE_WIDTH / 2;
      const y2 = node.y;
      const middle = (y1 + y2) / 2;
      d = `M${x1},${y1} C${x1},${middle} ${x2},${middle} ${x2},${y2}`;
    } else if (mode === 'radial') {
      const x1 = parent.x + NODE_WIDTH / 2;
      const y1 = parent.y + heights.get(parent.id) / 2;
      const x2 = node.x + NODE_WIDTH / 2;
      const y2 = node.y + heights.get(node.id) / 2;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      d = `M${x1},${y1} Q${mx},${my - 14} ${x2},${y2}`;
    } else {
      const x1 = parent.x + NODE_WIDTH;
      const y1 = parent.y + heights.get(parent.id) / 2;
      const x2 = node.x;
      const y2 = node.y + heights.get(node.id) / 2;
      const middle = (x1 + x2) / 2;
      d = `M${x1},${y1} C${middle},${y1} ${middle},${y2} ${x2},${y2}`;
    }
    path.setAttribute('d', d);
    path.setAttribute('class', 'tree-edge');
    path.style.stroke = branchColor(node);
    svg.append(path);
  });

  layer.style.width = `${maxX}px`;
  layer.style.height = `${maxY}px`;
  layer.style.transform = `scale(${scale})`;
  space.style.width = `${Math.max(canvas.clientWidth, maxX * scale)}px`;
  space.style.height = `${Math.max(canvas.clientHeight, maxY * scale)}px`;
  $('#zoomValue').textContent = `${Math.round(scale * 100)}%`;
  $('#canvasEmpty').hidden = map.nodes.length !== 0;
  $('#addChild').disabled = !selectedId;
  $('#addSibling').disabled = !selectedId;
  canvas.scrollLeft = scrollLeft;
  canvas.scrollTop = scrollTop;
  updateFocusButton();
  drawMinimap();
}

function renderInspector() {
  const node = currentNode();
  const body = $('#inspectorBody');
  if (!node) {
    body.innerHTML = `
      <div class="inspector-empty">
        <span class="icon">${iconMarkup('cursor')}</span>
        <strong>Nenhum bloco selecionado</strong>
        <p>Selecione uma ideia no mapa para editar seu título, cor e ramificações.</p>
      </div>`;
    return;
  }

  body.innerHTML = `
    <div class="field">
      <label for="editTitle">TÍTULO</label>
      <input id="editTitle" type="text" maxlength="90" value="${escapeHTML(node.title)}" placeholder="Nome da ideia">
      <p class="field-help">O título aparece diretamente no bloco.</p>
    </div>
    <div class="field">
      <label for="editType">TIPO DE BLOCO</label>
      <select id="editType" class="field-select">
        ${Object.entries(NODE_TYPES).map(([value, label]) => `<option value="${value}" ${node.type === value ? 'selected' : ''}>${label.charAt(0) + label.slice(1).toLowerCase()}</option>`).join('')}
      </select>
      <p class="field-help">Use tipos para diferenciar conceitos, dúvidas e ações.</p>
    </div>
    <div class="field">
      <label>COR DO BLOCO</label>
      <div class="color-options">
        ${COLORS.map(color => `<button type="button" class="color-choice ${node.color === color ? 'active' : ''}" data-color="${color}" aria-label="Cor ${color}" title="${color}"></button>`).join('')}
      </div>
    </div>
    <div class="inspector-actions">
      <button class="inspector-action" id="childBtn"><span class="icon">${iconMarkup('corner-down-right')}</span> Criar filho</button>
      <button class="inspector-action" id="siblingBtn"><span class="icon">${iconMarkup('sibling')}</span> Criar irmão</button>
      <button class="inspector-action danger" id="deleteBtn"><span class="icon">${iconMarkup('trash')}</span> Excluir bloco e descendentes</button>
    </div>`;

  $('#editTitle').addEventListener('input', event => {
    node.title = event.target.value;
    renderTree();
    markChanged();
  });
  $('#editType').addEventListener('change', event => {
    node.type = event.target.value;
    markChanged();
    renderTree();
  });
  $$('.color-choice').forEach(button => button.addEventListener('click', () => {
    node.color = button.dataset.color;
    markChanged();
    renderTree();
    renderInspector();
  }));
  extendInspector(node);
  $('#childBtn').addEventListener('click', () => addNode(node.id));
  $('#siblingBtn').addEventListener('click', () => { if (focusModeNodeId === node.id) focusModeNodeId = null; addNode(node.parent); });
  $('#deleteBtn').addEventListener('click', deleteSelectedNode);
}

function openNameDialog(nodeId) {
  pendingNodeId = nodeId;
  $('#newNodeTitle').value = '';
  $('#nameDialog').hidden = false;
  document.body.classList.add('dialog-open');
  requestAnimationFrame(() => $('#newNodeTitle').focus());
}

function closeNameDialog() {
  $('#nameDialog').hidden = true;
  document.body.classList.remove('dialog-open');
  pendingNodeId = null;
}

function finishNodeName(title) {
  const node = currentNode(pendingNodeId);
  if (node) node.title = title.trim() || 'Nova ideia';
  closeNameDialog();
  selectedId = node?.id || null;
  markChanged();
  renderTree();
  renderInspector();
  if ($('#editTitle')) $('#editTitle').focus();
}

function addNode(parentId) {
  const map = currentMap();
  const node = {
    id: makeId(),
    parent: parentId || null,
    title: '',
    type: 'idea',
    color: 'violet',
    collapsed: false
  };
  map.nodes.push(node);
  if (parentId) {
    const parent = map.nodes.find(item => item.id === parentId);
    if (parent) parent.collapsed = false;
  }
  selectedId = node.id;
  markChanged();
  renderTree();
  renderInspector();
  openNameDialog(node.id);
}

function deleteSelectedNode() {
  const node = currentNode();
  if (!node) return;
  const ids = new Set([node.id, ...descendantsOf(node.id)]);
  if (focusModeNodeId && ids.has(focusModeNodeId)) focusModeNodeId = null;
  currentMap().nodes = currentMap().nodes.filter(item => !ids.has(item.id));
  selectedId = null;
  markChanged();
  renderTree();
  renderInspector();
  showToast('Bloco e suas ramificações foram removidos.');
}

function startNodeDrag(event, nodeId) {
  if (event.button !== 0 || event.target.closest('button')) return;
  dragState = { id: nodeId, startX: event.clientX, startY: event.clientY, moved: false };
  window.addEventListener('pointermove', moveNodeDrag);
  window.addEventListener('pointerup', endNodeDrag);
  window.addEventListener('pointercancel', cancelNodeDrag);
}

function stopDragListeners() {
  window.removeEventListener('pointermove', moveNodeDrag);
  window.removeEventListener('pointerup', endNodeDrag);
  window.removeEventListener('pointercancel', cancelNodeDrag);
}

function nodeAtPoint(x, y, movingId) {
  return document.elementsFromPoint(x, y)
    .map(element => element.closest('.tree-node'))
    .find(element => element && element.dataset.id !== movingId);
}

function moveNodeDrag(event) {
  if (!dragState) return;
  const dx = event.clientX - dragState.startX;
  const dy = event.clientY - dragState.startY;
  if (Math.abs(dx) + Math.abs(dy) > 7) dragState.moved = true;
  if (!dragState.moved) return;

  document.body.classList.add('dragging');
  $$('.tree-node').forEach(element => {
    element.classList.toggle('drag-source', element.dataset.id === dragState.id);
    const target = nodeAtPoint(event.clientX, event.clientY, dragState.id);
    element.classList.toggle('drop-target', element === target);
  });
}

function endNodeDrag(event) {
  if (!dragState) return;
  stopDragListeners();
  document.body.classList.remove('dragging');
  const sourceId = dragState.id;
  const moved = dragState.moved;
  const target = moved ? nodeAtPoint(event.clientX, event.clientY, sourceId) : null;

  if (target) {
    const targetId = target.dataset.id;
    if (descendantsOf(sourceId).includes(targetId) || sourceId === targetId) {
      showToast('Um bloco não pode ser movido para dentro da própria ramificação.');
    } else {
      const source = currentNode(sourceId);
      const destination = currentNode(targetId);
      if (source && destination) {
        source.parent = targetId;
        destination.collapsed = false;
        markChanged();
        showToast('Conexão atualizada.');
      }
    }
  }

  selectedId = sourceId;
  dragState = null;
  suppressClickUntil = Date.now() + 250;
  renderTree();
  renderInspector();
  if (!moved) {
    selectedId = sourceId;
    renderTree();
    renderInspector();
  }
}

function cancelNodeDrag() {
  stopDragListeners();
  document.body.classList.remove('dragging');
  dragState = null;
  renderTree();
}

function changeView(viewName) {
  $('#editorView').hidden = viewName !== 'editor';
  $('#templatesView').hidden = viewName !== 'templates';
  $$('.side-link').forEach(button => button.classList.toggle('active', button.dataset.view === viewName));
}

function createMap() {
  const map = { id: makeId(), title: 'Novo mapa', layout: 'right', nodes: [], updated: Date.now() };
  maps.unshift(map);
  activeMapId = map.id;
  selectedId = null;
  focusModeNodeId = null;
  scale = 1;
  changeView('editor');
  render();
  markChanged();
  showToast('Novo mapa criado. Adicione seu primeiro bloco.');
}

const TEMPLATES = {
  project: ['Organização de projetos', ['Objetivos', 'Planejamento', 'Execução', 'Recursos', 'Cronograma', 'Resultados']],
  app: ['Desenvolvimento de aplicativos', ['Pesquisa', 'Produto', 'Interface', 'Programação', 'Testes', 'Publicação']],
  study: ['Mapa de estudos', ['Conceitos', 'Contexto', 'Características', 'Exemplos', 'Resumo', 'Questões']],
  brainstorm: ['Brainstorming', ['Possibilidades', 'Público', 'Problemas', 'Soluções', 'Referências', 'Próximos passos']]
};

function useTemplate(key) {
  const [title, items] = TEMPLATES[key] || TEMPLATES.project;
  const root = { id: makeId(), parent: null, title, type: 'idea', color: 'violet', collapsed: false };
  const nodes = [root];
  items.forEach((item, index) => nodes.push({ id: makeId(), parent: root.id, title: item, type: 'idea', color: COLORS[index % COLORS.length], collapsed: false }));
  const map = { id: makeId(), title, layout: key === 'study' ? 'down' : 'right', nodes, updated: Date.now() };
  maps.unshift(map);
  activeMapId = map.id;
  selectedId = null;
  focusModeNodeId = null;
  scale = 1;
  changeView('editor');
  render();
  markChanged();
  showToast('Modelo adicionado aos seus mapas.');
}

function setZoom(value) {
  const canvas = $('#canvas');
  const centerX = (canvas.scrollLeft + canvas.clientWidth / 2) / scale;
  const centerY = (canvas.scrollTop + canvas.clientHeight / 2) / scale;
  scale = Math.max(.25, Math.min(2, value));
  renderTree();
  canvas.scrollLeft = centerX * scale - canvas.clientWidth / 2;
  canvas.scrollTop = centerY * scale - canvas.clientHeight / 2;
  drawMinimap();
}

function fitMap() {
  const nodes = $$('.tree-node');
  if (!nodes.length) { scale = 1; renderTree(); return; }
  const minX = Math.min(...nodes.map(node => node.offsetLeft));
  const minY = Math.min(...nodes.map(node => node.offsetTop));
  const maxX = Math.max(...nodes.map(node => node.offsetLeft + node.offsetWidth));
  const maxY = Math.max(...nodes.map(node => node.offsetTop + node.offsetHeight));
  const canvas = $('#canvas');
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  scale = Math.max(.25, Math.min(1, (canvas.clientWidth - 70) / width, (canvas.clientHeight - 70) / height));
  renderTree();
  canvas.scrollLeft = (minX + width / 2) * scale - canvas.clientWidth / 2;
  canvas.scrollTop = (minY + height / 2) * scale - canvas.clientHeight / 2;
  drawMinimap();
}

function updateFocusButton() {
  const button = $('#focusMode');
  if (!button) return;
  const active = Boolean(focusModeNodeId);
  button.classList.toggle('active', active);
  button.setAttribute('aria-pressed', String(active));
  button.textContent = active ? 'Sair do foco' : 'Modo foco';
  button.title = active ? 'Voltar a exibir o mapa inteiro' : 'Exibir apenas o bloco selecionado e suas ramificações';
}

function toggleFocusMode() {
  if (focusModeNodeId) {
    focusModeNodeId = null;
    renderTree();
    fitMap();
    showToast('Mapa completo restaurado.');
    return;
  }
  if (!selectedId || !currentNode()) {
    showToast('Selecione um bloco para entrar no modo foco.');
    return;
  }
  focusModeNodeId = selectedId;
  renderTree();
  fitMap();
  showToast('Modo foco ativado.');
}

function drawMinimap() {
  const wrapper = $('#minimap');
  const canvas = $('#minimapCanvas');
  if (!wrapper || !canvas) return;
  wrapper.hidden = !minimapVisible || $('#editorView').hidden || !visibleNodes().length;
  if (wrapper.hidden) return;

  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  const layer = $('#treeLayer');
  const mapWidth = Math.max(1, parseFloat(layer.style.width) || width);
  const mapHeight = Math.max(1, parseFloat(layer.style.height) || height);
  const pad = 8;
  const factor = Math.min((width - pad * 2) / mapWidth, (height - pad * 2) / mapHeight);
  const offsetX = (width - mapWidth * factor) / 2;
  const offsetY = (height - mapHeight * factor) / 2;
  minimapTransform = { factor, offsetX, offsetY, mapWidth, mapHeight };

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = getComputedStyle(wrapper).getPropertyValue('--minimap-bg').trim() || 'rgba(12,16,24,.94)';
  ctx.fillRect(0, 0, width, height);
  const visible = visibleNodes();
  const visibleIds = new Set(visible.map(node => node.id));
  const elements = new Map($$('.tree-node').map(element => [element.dataset.id, element]));

  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(157, 169, 190, .55)';
  visible.forEach(node => {
    const parent = currentMap().nodes.find(item => item.id === node.parent);
    if (!parent || !visibleIds.has(parent.id)) return;
    const source = elements.get(parent.id);
    const target = elements.get(node.id);
    if (!source || !target) return;
    ctx.beginPath();
    ctx.moveTo(offsetX + (source.offsetLeft + source.offsetWidth / 2) * factor, offsetY + (source.offsetTop + source.offsetHeight / 2) * factor);
    ctx.lineTo(offsetX + (target.offsetLeft + target.offsetWidth / 2) * factor, offsetY + (target.offsetTop + target.offsetHeight / 2) * factor);
    ctx.stroke();
  });

  visible.forEach(node => {
    const element = elements.get(node.id);
    if (!element) return;
    const x = offsetX + element.offsetLeft * factor;
    const y = offsetY + element.offsetTop * factor;
    const w = Math.max(3, element.offsetWidth * factor);
    const h = Math.max(2, element.offsetHeight * factor);
    const palette = { violet: '#8f82e5', teal: '#55a79a', amber: '#c49a5c', rose: '#b77a9b', blue: '#6999bd' };
    ctx.fillStyle = node.id === selectedId ? '#ffffff' : (palette[node.color] || palette.violet);
    ctx.globalAlpha = node.id === selectedId ? 1 : .78;
    ctx.fillRect(x, y, w, h);
  });
  ctx.globalAlpha = 1;

  const viewport = $('#canvas');
  const viewX = viewport.scrollLeft / scale;
  const viewY = viewport.scrollTop / scale;
  const viewW = viewport.clientWidth / scale;
  const viewH = viewport.clientHeight / scale;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  ctx.fillRect(offsetX + viewX * factor, offsetY + viewY * factor, Math.max(5, viewW * factor), Math.max(5, viewH * factor));
  ctx.strokeRect(offsetX + viewX * factor, offsetY + viewY * factor, Math.max(5, viewW * factor), Math.max(5, viewH * factor));
}

function navigateMinimap(event) {
  if (!minimapTransform) return;
  const canvas = $('#minimapCanvas');
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * canvas.width / rect.width;
  const py = (event.clientY - rect.top) * canvas.height / rect.height;
  const { factor, offsetX, offsetY } = minimapTransform;
  const mapX = (px - offsetX) / factor;
  const mapY = (py - offsetY) / factor;
  const viewport = $('#canvas');
  viewport.scrollLeft = Math.max(0, mapX * scale - viewport.clientWidth / 2);
  viewport.scrollTop = Math.max(0, mapY * scale - viewport.clientHeight / 2);
  drawMinimap();
}

function openSearch() {
  $('#searchDialog').hidden = false;
  $('#searchInput').value = '';
  renderSearchResults('');
  requestAnimationFrame(() => $('#searchInput').focus());
}

function closeSearch() {
  $('#searchDialog').hidden = true;
  searchActiveIndex = -1;
}

function renderSearchResults(query) {
  const results = $('#searchResults');
  const normalized = query.trim().toLocaleLowerCase('pt-BR');
  const items = currentMap().nodes.filter(node => {
    const title = String(node.title || '').toLocaleLowerCase('pt-BR');
    const type = (NODE_TYPES[node.type] || 'IDEIA').toLocaleLowerCase('pt-BR');
    return normalized && (`${title} ${type}`).includes(normalized);
  }).slice(0, 30);
  searchActiveIndex = items.length ? 0 : -1;
  if (!normalized) {
    results.innerHTML = '<p class="search-empty">Digite para pesquisar neste mapa.</p>';
    return;
  }
  if (!items.length) {
    results.innerHTML = '<p class="search-empty">Nenhum tópico encontrado.</p>';
    return;
  }
  results.innerHTML = items.map((node, index) => `
    <button class="search-result ${index === searchActiveIndex ? 'active' : ''}" type="button" data-search-node="${escapeHTML(node.id)}" data-search-index="${index}">
      <span class="search-result-title">${escapeHTML(node.title || 'Sem título')}</span>
      <span class="search-result-type">${NODE_TYPES[node.type] || 'IDEIA'}</span>
    </button>`).join('');
  results.querySelectorAll('[data-search-node]').forEach(button => button.addEventListener('click', () => selectSearchResult(button.dataset.searchNode)));
}

function selectSearchResult(nodeId) {
  const map = currentMap();
  const node = map.nodes.find(item => item.id === nodeId);
  if (!node) return;
  let parent = map.nodes.find(item => item.id === node.parent);
  while (parent) {
    parent.collapsed = false;
    parent = map.nodes.find(item => item.id === parent.parent);
  }
  focusModeNodeId = null;
  selectedId = nodeId;
  markChanged();
  closeSearch();
  changeView('editor');
  renderTree();
  renderInspector();
  const element = $(`.tree-node[data-id="${CSS.escape(nodeId)}"]`);
  if (element) {
    const canvas = $('#canvas');
    canvas.scrollLeft = Math.max(0, (element.offsetLeft + element.offsetWidth / 2) * scale - canvas.clientWidth / 2);
    canvas.scrollTop = Math.max(0, (element.offsetTop + element.offsetHeight / 2) * scale - canvas.clientHeight / 2);
    drawMinimap();
  }
}

function exportJSON() {
  const blob = new Blob([JSON.stringify(currentMap(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${(currentMap().title || 'mindtree').replace(/[^a-z0-9-_]/gi, '_')}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast('Arquivo JSON exportado.');
}

function exportPNG() {
  const nodes = $$('.tree-node');
  if (!nodes.length) { showToast('Adicione blocos antes de exportar.'); return; }
  const layer = $('#treeLayer');
  const width = parseFloat(layer.style.width) || 900;
  const height = parseFloat(layer.style.height) || 600;
  const output = document.createElement('canvas');
  const ratio = 2;
  output.width = width * ratio;
  output.height = height * ratio;
  const context = output.getContext('2d');
  context.scale(ratio, ratio);
  context.fillStyle = getComputedStyle($('#canvas')).backgroundColor || '#121720';
  context.fillRect(0, 0, width, height);

  $$('#edges path').forEach(path => {
    context.beginPath();
    context.strokeStyle = path.style.stroke || '#8f82e5';
    context.lineWidth = 1.7;
    context.stroke(new Path2D(path.getAttribute('d')));
  });

  nodes.forEach(element => {
    const x = element.offsetLeft;
    const y = element.offsetTop;
    const style = getComputedStyle(element);
    const radius = 6;
    context.fillStyle = style.backgroundColor;
    context.strokeStyle = style.borderColor;
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, y, element.offsetWidth, element.offsetHeight, radius);
    context.fill();
    context.stroke();

    const tag = element.querySelector('.node-tag');
    const title = element.querySelector('.node-title');
    context.textBaseline = 'top';
    context.font = '700 8px Inter, sans-serif';
    context.fillStyle = '#aca2ec';
    context.fillText(tag.textContent, x + 11, y + 9);
    context.font = '600 11px Inter, sans-serif';
    context.fillStyle = style.color;
    const words = title.textContent.split(/\s+/);
    let line = '';
    let lineY = y + 25;
    words.forEach(word => {
      const candidate = line ? `${line} ${word}` : word;
      if (context.measureText(candidate).width > element.offsetWidth - 22 && line) {
        context.fillText(line, x + 11, lineY);
        line = word;
        lineY += 14;
      } else line = candidate;
    });
    if (line) context.fillText(line, x + 11, lineY);
  });

  const link = document.createElement('a');
  link.href = output.toDataURL('image/png');
  link.download = 'mindtree.png';
  link.click();
  showToast('Imagem PNG exportada.');
}

function applyTheme(theme) {
  const allowed = ['default', 'light', 'forest', 'midnight'];
  const value = allowed.includes(theme) ? theme : 'default';
  document.documentElement.dataset.theme = value;
  $('#themeSelect').value = value;
  try { localStorage.setItem(THEME_KEY, value); } catch { /* armazenamento opcional */ }
}

function toggleAll(collapse) {
  const nodes = currentMap().nodes;
  nodes.forEach(node => {
    if (childrenOf(node.id, nodes).length) node.collapsed = collapse;
  });
  markChanged();
  renderTree();
}

function bindEvents() {
  $('#newMap').addEventListener('click', createMap);
  $('#addRoot').addEventListener('click', () => addNode(null));
  $('#emptyAdd').addEventListener('click', () => addNode(null));
  $('#addChild').addEventListener('click', () => selectedId ? addNode(selectedId) : showToast('Selecione um bloco primeiro.'));
  $('#addSibling').addEventListener('click', () => {
    const node = currentNode();
    if (node) { if (focusModeNodeId === node.id) focusModeNodeId = null; addNode(node.parent); }
    else showToast('Selecione um bloco primeiro.');
  });
  $('#undo').addEventListener('click', undo);
  $('#redo').addEventListener('click', redo);
  $('#collapseAll').addEventListener('click', () => toggleAll(true));
  $('#expandAll').addEventListener('click', () => toggleAll(false));
  $('#save').addEventListener('click', () => { clearTimeout(saveTimer); saveNow(); showToast('Mapa salvo neste dispositivo.'); });
  $('#saveNow').addEventListener('click', () => { clearTimeout(saveTimer); saveNow(); showToast('Mapas salvos.'); });
  $('#export').addEventListener('click', exportJSON);
  $('#exportPng').addEventListener('click', exportPNG);
  $('#zoomIn').addEventListener('click', () => setZoom(scale * 1.2));
  $('#zoomOut').addEventListener('click', () => setZoom(scale / 1.2));
  $('#fitMap').addEventListener('click', fitMap);
  $('#focusMode').addEventListener('click', toggleFocusMode);
  $('#toggleMinimap').addEventListener('click', () => {
    minimapVisible = !minimapVisible;
    $('#toggleMinimap').setAttribute('aria-pressed', String(minimapVisible));
    drawMinimap();
  });
  $('#openSearch').addEventListener('click', openSearch);
  $('#openSearchCanvas').addEventListener('click', openSearch);
  $('#closeSearch').addEventListener('click', closeSearch);
  $('#searchInput').addEventListener('input', event => renderSearchResults(event.target.value));
  $('#searchDialog').addEventListener('click', event => { if (event.target === $('#searchDialog')) closeSearch(); });
  $('#minimapCanvas').addEventListener('pointerdown', event => { minimapDragging = true; $('#minimapCanvas').setPointerCapture(event.pointerId); navigateMinimap(event); });
  $('#minimapCanvas').addEventListener('pointermove', event => { if (minimapDragging) navigateMinimap(event); });
  $('#minimapCanvas').addEventListener('pointerup', () => { minimapDragging = false; });
  $('#minimapCanvas').addEventListener('pointercancel', () => { minimapDragging = false; });
  $('#themeSelect').addEventListener('change', event => applyTheme(event.target.value));
  $('#layoutSelect').addEventListener('change', event => {
    currentMap().layout = event.target.value;
    renderTree();
    fitMap();
    markChanged();
  });
  $('#mapTitle').addEventListener('input', event => {
    currentMap().title = event.target.value;
    $('#crumbTitle').textContent = event.target.value || 'Mapa sem título';
    renderMapList();
    markChanged();
  });

  $$('.side-link').forEach(button => button.addEventListener('click', () => changeView(button.dataset.view)));
  $$('.template-option').forEach(button => button.addEventListener('click', () => useTemplate(button.dataset.template)));
  $('#back').addEventListener('click', () => changeView('editor'));
  $('#menu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  $('#nameForm').addEventListener('submit', event => {
    event.preventDefault();
    finishNodeName($('#newNodeTitle').value);
  });
  $('#cancelName').addEventListener('click', () => finishNodeName('Nova ideia'));
  $('#nameDialog').addEventListener('click', event => {
    if (event.target === $('#nameDialog')) finishNodeName('Nova ideia');
  });

  document.addEventListener('keydown', event => {
    const nameDialogOpen = !$('#nameDialog').hidden;
    const searchDialogOpen = !$('#searchDialog').hidden;
    const typing = event.target.closest('input, textarea, select, button, a, [contenteditable="true"]');

    if (nameDialogOpen) {
      if (event.key === 'Escape') { event.preventDefault(); finishNodeName('Nova ideia'); }
      return;
    }
    if (searchDialogOpen) {
      if (event.key === 'Escape') { event.preventDefault(); closeSearch(); }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const buttons = [...$('#searchResults').querySelectorAll('[data-search-node]')];
        if (buttons.length) {
          event.preventDefault();
          searchActiveIndex = (searchActiveIndex + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
          buttons.forEach((button, index) => button.classList.toggle('active', index === searchActiveIndex));
          buttons[searchActiveIndex].focus();
        }
      }
      if (event.key === 'Enter') {
        const buttons = [...$('#searchResults').querySelectorAll('.search-result')];
        const active = buttons[searchActiveIndex] || $('#searchResults .search-result.active') || buttons[0];
        if (active) { event.preventDefault(); selectSearchResult(active.dataset.searchNode); }
      }
      return;
    }

    const command = event.ctrlKey || event.metaKey;
    if (command && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); return; }
    if (command && event.shiftKey && event.key.toLowerCase() === 'f') { event.preventDefault(); toggleFocusMode(); return; }
    if (command && event.key.toLowerCase() === 'z' && !typing) { event.preventDefault(); event.shiftKey ? redo() : undo(); return; }
    if (command && event.key.toLowerCase() === 'y' && !typing) { event.preventDefault(); redo(); return; }
    if (command && !typing && !$('#editorView').hidden && !String(getSelection())) {
      const run = { c: copyBranch, v: pasteBranch, d: duplicateBranch }[event.key.toLowerCase()];
      if (run) { event.preventDefault(); run(); return; }
    }
    if (command && event.key.toLowerCase() === 'n' && !typing) { event.preventDefault(); createMap(); return; }
    if (command && (event.key === '+' || event.key === '=')) { event.preventDefault(); setZoom(scale * 1.15); return; }
    if (command && event.key === '-') { event.preventDefault(); setZoom(scale / 1.15); return; }
    if (event.key === 'Escape' && focusModeNodeId) { event.preventDefault(); focusModeNodeId = null; renderTree(); fitMap(); return; }
    if (typing || $('#editorView').hidden || event.ctrlKey || event.metaKey || event.altKey) return;
    const node = currentNode();
    if (!node) return;
    const actions = {
      Tab: () => addNode(node.id),
      Enter: () => { if (focusModeNodeId === node.id) focusModeNodeId = null; addNode(node.parent); },
      Delete: deleteSelectedNode,
      ' ': () => { node.collapsed = !node.collapsed; markChanged(); renderTree(); }
    };
    if (actions[event.key]) { event.preventDefault(); actions[event.key](); }
    if (event.key === 'F2') { event.preventDefault(); $('#editTitle')?.focus(); }
  });

  // Arrastar o fundo com o mouse desloca a área de visualização.
  $('#canvas').addEventListener('scroll', () => drawMinimap(), { passive: true });

  $('#canvas').addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (event.target.closest('.tree-node, .canvas-toolbar, .canvas-empty, .minimap')) return;
    const canvas = $('#canvas');
    const origin = { x: event.clientX + canvas.scrollLeft, y: event.clientY + canvas.scrollTop };
    const move = pointer => {
      canvas.scrollLeft = origin.x - pointer.clientX;
      canvas.scrollTop = origin.y - pointer.clientY;
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  });

  // Zoom com Ctrl + roda do mouse e gesto de pinça em telas sensíveis ao toque.
  $('#canvas').addEventListener('wheel', event => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    setZoom(scale * (event.deltaY < 0 ? 1.08 : 1 / 1.08));
  }, { passive: false });
  const canvas = $('#canvas');
  const touchDistance = touches => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  let pinchStart = null;
  canvas.addEventListener('touchstart', event => {
    if (event.touches.length === 2) pinchStart = { distance: touchDistance(event.touches), scale };
  }, { passive: true });
  canvas.addEventListener('touchmove', event => {
    if (event.touches.length !== 2 || !pinchStart) return;
    event.preventDefault();
    setZoom(pinchStart.scale * touchDistance(event.touches) / pinchStart.distance);
  }, { passive: false });
  canvas.addEventListener('touchend', event => { if (event.touches.length < 2) pinchStart = null; });

  window.addEventListener('resize', () => { if (!dragState) renderTree(); });
}

function initialize() {
  mountIcons();
  try {
    maps = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(maps)) maps = [];
  } catch {
    maps = [];
  }
  normalizeMaps();
  if (!maps.length) maps = [starterMap()];
  activeMapId = maps[0].id;
  snapshot = JSON.stringify(maps);
  applyTheme(localStorage.getItem(THEME_KEY) || 'default');
  bindEvents();
  render();
  if (document.fonts?.ready) document.fonts.ready.then(() => renderTree());
  // Atualiza mapas legados sem apagar a descrição antiga armazenada.
  saveNow();
}

// 1.5: notas, links, destaque, copiar/duplicar ramos e importação
const CLIP_KEY = 'mindtree_clipboard';
const safeLink = value => /^https?:\/\/\S+$/i.test(value || '') ? value : '';

function decorateNode(element, node) {
  element.classList.toggle('highlight', Boolean(node.highlight));
  const marks = [node.details && 'Nota', safeLink(node.link) && 'Link'].filter(Boolean);
  if (marks.length) element.insertAdjacentHTML('beforeend', `<div class="node-marks">${marks.join(' / ')}</div>`);
}

// Novos ids para o ramo; o primeiro item passa a ser filho de parentId
function cloneBranch(branch, parentId) {
  const ids = new Map(branch.map(node => [node.id, makeId()]));
  return branch.map((node, i) => ({ ...node, id: ids.get(node.id), parent: i ? ids.get(node.parent) : parentId }));
}

function branchOf(node) {
  const ids = new Set(descendantsOf(node.id));
  return [node, ...currentMap().nodes.filter(item => ids.has(item.id))];
}

function insertBranch(branch, parentId) {
  const copy = cloneBranch(branch, parentId);
  const parent = currentNode(parentId);
  if (parent) parent.collapsed = false; else focusModeNodeId = null;
  currentMap().nodes.push(...copy);
  selectedId = copy[0].id;
  markChanged(); renderTree(); renderInspector();
}

function copyBranch() {
  const node = currentNode();
  if (!node) return showToast('Selecione um bloco primeiro.');
  try {
    localStorage.setItem(CLIP_KEY, JSON.stringify(branchOf(node)));
    showToast('Ramo copiado.');
  } catch { showToast('Não foi possível copiar: armazenamento cheio.'); }
}

function pasteBranch() {
  let branch;
  try { branch = JSON.parse(localStorage.getItem(CLIP_KEY)); } catch {}
  if (!branch?.length) return showToast('Nada para colar.');
  insertBranch(branch, currentNode()?.id || null);
}

function duplicateBranch() {
  const node = currentNode();
  if (node) insertBranch(branchOf(node), node.parent);
}

function extendInspector(node) {
  $('.inspector-actions').insertAdjacentHTML('beforebegin', `
    <div class="field"><label for="editDetails">Notas</label>
      <textarea id="editDetails" rows="5" maxlength="5000">${escapeHTML(node.details)}</textarea></div>
    <div class="field"><label for="editLink">Link externo</label>
      <input id="editLink" type="url" placeholder="https://" value="${escapeHTML(node.link)}">
      <a id="openLink" target="_blank" rel="noopener noreferrer">Abrir link</a></div>
    <label class="check"><input id="editHighlight" type="checkbox" ${node.highlight ? 'checked' : ''}> Destacar bloco</label>`);
  const showLink = () => {
    const url = safeLink(node.link);
    $('#openLink').hidden = !url;
    if (url) $('#openLink').href = url;
  };
  showLink();
  const bind = (selector, key, prop = 'value') => $(selector).addEventListener('input', event => {
    node[key] = event.target[prop];
    showLink(); markChanged(); renderTree();
  });
  bind('#editDetails', 'details');
  bind('#editLink', 'link');
  bind('#editHighlight', 'highlight', 'checked');
  [['Duplicar ramo', duplicateBranch], ['Copiar ramo', copyBranch], ['Colar como filho', pasteBranch]].forEach(([label, action]) => {
    const button = document.createElement('button');
    button.className = 'inspector-action';
    button.textContent = label;
    button.addEventListener('click', action);
    $('.inspector-actions').append(button);
  });
}

// Recusa arquivos com ids repetidos, pais inexistentes ou ciclos
function parseMap(text) {
  const data = JSON.parse(text);
  const byId = new Map(data.nodes.map(node => [node.id, node]));
  if (byId.size !== data.nodes.length) throw new Error('ids');
  data.nodes.forEach(node => {
    const seen = new Set();
    for (let item = node; item.parent; item = byId.get(item.parent)) {
      if (seen.has(item.id) || !byId.has(item.parent)) throw new Error('hierarquia');
      seen.add(item.id);
    }
  });
  const ids = new Map(data.nodes.map(node => [node.id, makeId()]));
  return {
    ...data, id: makeId(), title: String(data.title || 'Mapa importado'),
    nodes: data.nodes.map(node => ({ ...node, id: ids.get(node.id), parent: node.parent ? ids.get(node.parent) : null }))
  };
}

function importText(text) {
  try {
    const map = parseMap(text);
    maps.unshift(map);
    activeMapId = map.id; selectedId = null; focusModeNodeId = null;
    normalizeMaps(); markChanged(); changeView('editor'); render();
    showToast('Mapa importado.');
  } catch { showToast('Arquivo inválido. Use um JSON exportado pelo MindTree.'); }
}

function setupImport() {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
  const button = Object.assign(document.createElement('button'), { id: 'import', type: 'button', textContent: 'Importar' });
  button.className = $('#export').className;
  button.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    if (input.files[0]) importText(await input.files[0].text());
    input.value = '';
  });
  $('#export').before(button, input);
}

setupImport();
initialize();
