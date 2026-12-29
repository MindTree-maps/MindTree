const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const KEY = 'mindtree_v11';
const THEME_KEY = 'mindtree_theme';
const THEMES = ['default', 'light', 'forest', 'midnight'];
const NODE_W = 178;
const BRANCH_COLORS = ['#8979f5', '#3bb3a5', '#e0a44a', '#d96c9b', '#4c9be8', '#7bc45c'];
let lastTap = {};
let ringId = null;
let ringTimer = null;

function markParent(nid) {
    ringId = nid;
    clearTimeout(ringTimer);
    ringTimer = setTimeout(() => {
        ringId = null;
        $$('.new-parent').forEach(el => el.classList.remove('new-parent'));
    }, 4000);
}
const edgesSvg = $('#edges');

let maps = [];
let active = null;
let selected = null;
let scale = 1;
let drag = null;
let toastTimer;

const id = () => Math.random().toString(36).slice(2, 10);

const colors = ['violet', 'teal', 'amber', 'rose'];

const starter = () => ({
    id: id(),
    title: 'Meu projeto',
    nodes: [
        {
            id: 'root',
            parent: null,
            title: 'Meu projeto',
            note: 'Objetivo principal',
            tag: 'OBJETIVO',
            color: 'violet',
            collapsed: false
        },
        {
            id: 'a',
            parent: 'root',
            title: 'Planejamento',
            note: 'Organizar as etapas',
            tag: 'ETAPA',
            color: 'teal',
            collapsed: false
        },
        {
            id: 'b',
            parent: 'root',
            title: 'Execução',
            note: 'Colocar em prática',
            tag: 'ETAPA',
            color: 'amber',
            collapsed: false
        },
        {
            id: 'c',
            parent: 'a',
            title: 'Pesquisa',
            note: 'Referências e requisitos',
            tag: 'TAREFA',
            color: 'rose',
            collapsed: false
        },
        {
            id: 'd',
            parent: 'a',
            title: 'Cronograma',
            note: 'Prazos e prioridades',
            tag: 'TAREFA',
            color: 'teal',
            collapsed: false
        },
        {
            id: 'e',
            parent: 'b',
            title: 'Desenvolvimento',
            note: 'Construção do projeto',
            tag: 'TAREFA',
            color: 'violet',
            collapsed: false
        }
    ],
    updated: Date.now()
});

function current() {
    return maps.find(m => m.id === active);
}

function save() {
    localStorage.setItem(KEY, JSON.stringify(maps));
    $('#saveStatus').textContent = '● Salvo';
}

let undoStack = [];
let redoStack = [];
let snapshot = localStorage.getItem(KEY);
let lastEdit = 0;

function remember() {
    const now = JSON.stringify(maps);
    if (now === snapshot) return;

    // Digitação contínua conta como um único passo
    const typing = document.activeElement?.matches('input, textarea');
    if (snapshot && !(typing && Date.now() - lastEdit < 1000)) {
        undoStack.push(snapshot);
        if (undoStack.length > 50) undoStack.shift();
    }

    redoStack = [];
    snapshot = now;
    lastEdit = Date.now();
}

function undo() {
    if (!undoStack.length) return notify('Nada para desfazer.');

    redoStack.push(snapshot);
    snapshot = undoStack.pop();
    maps.splice(0, maps.length, ...JSON.parse(snapshot));
    if (!maps.some(m => m.id === active)) active = maps[0]?.id;
    selected = null;
    save();
    render();
}

function changed() {
    remember();
    $('#saveStatus').textContent = '● Salvando…';

    clearTimeout(window.st);

    window.st = setTimeout(save, 350);
}

function notify(t) {
    let el = $('#toast');

    el.textContent = t;
    el.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        el.classList.remove('show');
    }, 1900);
}

function esc(s = '') {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

function descendants(nid) {
    let out = [];

    function walk(p) {
        current().nodes
            .filter(n => n.parent === p)
            .forEach(n => {
                out.push(n.id);
                walk(n.id);
            });
    }

    walk(nid);

    return out;
}

function visibleNodes() {
    let hidden = new Set();

    current().nodes.forEach(n => {
        if (n.collapsed) {
            descendants(n.id).forEach(x => hidden.add(x));
        }
    });

    return current().nodes.filter(n => !hidden.has(n.id));
}

// POSIÇÕES INICIAIS
// Cada ramo reserva a altura de que precisa, então blocos não se sobrepõem.
function layout(nodes, heights) {
    const xGap = 250;
    const yGap = 28;
    const rootGap = 56;

    const ids = new Set(nodes.map(n => n.id));
    const children = p => nodes.filter(n => n.parent === p);
    const roots = nodes.filter(n => !n.parent || !ids.has(n.parent));
    const sizes = new Map();
    const stack = list =>
        list.reduce((t, k) => t + sizes.get(k.id), 0) +
        yGap * Math.max(0, list.length - 1);

    function measure(n) {
        const kids = children(n.id);
        kids.forEach(measure);
        sizes.set(n.id, Math.max(heights.get(n.id), stack(kids)));
    }

    let maxDepth = 0;

    function place(n, depth, top) {
        const kids = children(n.id);
        const block = sizes.get(n.id);
        const h = heights.get(n.id);
        let center = top + block / 2;

        maxDepth = Math.max(maxDepth, depth);

        if (kids.length) {
            let y = top + (block - stack(kids)) / 2;

            kids.forEach(k => {
                place(k, depth + 1, y);
                y += sizes.get(k.id) + yGap;
            });

            const mid = k => k.y + heights.get(k.id) / 2;
            center = (mid(kids[0]) + mid(kids[kids.length - 1])) / 2;
            center = Math.min(Math.max(center, top + h / 2), top + block - h / 2);
        }

        n.x = depth * xGap;
        n.y = center - h / 2;
    }

    let total = 0;

    roots.forEach(r => {
        measure(r);
        place(r, 0, total);
        total += sizes.get(r.id) + rootGap;
    });

    // Centraliza o conjunto na área visível
    const canvas = $('#canvas');
    const width = maxDepth * xGap + NODE_W;
    const height = Math.max(0, total - rootGap);
    const offsetX = Math.max(40, (canvas.clientWidth / scale - width) / 2);
    const offsetY = Math.max(40, ((canvas.clientHeight - 50) / scale - height) / 2);

    nodes.forEach(n => {
        n.x += offsetX;
        n.y += offsetY;
    });
}

function branchColor(node) {
    const all = current().nodes;
    const get = i => all.find(x => x.id === i);
    let n = node;

    while (get(n.parent)?.parent) n = get(n.parent);

    const i = all.filter(x => x.parent === n.parent).indexOf(n);

    return BRANCH_COLORS[Math.max(0, i) % BRANCH_COLORS.length];
}

function render() {
    let m = current();

    $('#mapTitle').value = m.title;
    $('#crumbTitle').textContent = m.title;

    $('#mapList').innerHTML = maps.map(x => `
        <button class="map-item ${x.id === active ? 'active' : ''}" data-id="${x.id}">
            ${esc(x.title)}
        </button>
    `).join('');

    $$('.map-item').forEach(b => {
        b.onclick = () => {
            active = b.dataset.id;
            selected = null;
            render();
        };
    });

    renderTree();
    renderInspector();
}

function renderTree() {
    const m = current();
    const nodes = visibleNodes();
    const layer = $('#treeLayer');
    const canvas = $('#canvas');
    const { scrollLeft, scrollTop } = canvas;
    const heights = new Map();
    const elements = new Map();

    layer.className = 'tree-layer';
    edgesSvg.innerHTML = '';
    edgesSvg.style.top = '0';
    edgesSvg.style.transform = '';
    // As linhas ficam dentro da mesma camada dos blocos: o zoom vale para ambos
    layer.replaceChildren(edgesSvg);

    nodes.forEach(n => {
        const kids = m.nodes.some(x => x.parent === n.id);
        const el = document.createElement('div');

        el.className = 'tree-node' + (selected === n.id ? ' selected' : '') + (n.parent ? '' : ' root') + (ringId === n.id ? ' new-parent' : '');
        el.dataset.id = n.id;
        el.dataset.color = n.color || 'violet';
        el.style.touchAction = 'none';

        el.innerHTML = `
            ${n.tag?.trim() ? `<div class="node-tag">${esc(n.tag)}</div>` : ''}
            <div class="node-title">${esc(n.title)}</div>
            ${n.note ? `<div class="node-note">${esc(n.note)}</div>` : ''}
            ${kids
                ? `<button class="node-collapse" title="Recolher/expandir">${n.collapsed ? '+' : '−'} ${descendants(n.id).length}</button>`
                : ''}
        `;

        el.addEventListener('click', e => {
            if (e.target.closest('.node-collapse')) {
                n.collapsed = !n.collapsed;
                renderTree();
                changed();
                return;
            }

            selected = n.id;
            renderTree();
            renderInspector();
        });

        el.addEventListener('pointerdown', e => startDrag(e, n.id));

        layer.append(el);
        elements.set(n.id, el);
    });

    elements.forEach((el, i) => heights.set(i, el.offsetHeight || 90));

    arrange(nodes, heights);

    let maxX = 0;
    let maxY = 0;

    nodes.forEach(n => {
        const el = elements.get(n.id);
        el.style.left = n.x + 'px';
        el.style.top = n.y + 'px';
        maxX = Math.max(maxX, n.x + NODE_W + 40);
        maxY = Math.max(maxY, n.y + heights.get(n.id) + 40);
    });

    layer.style.width = maxX + 'px';
    layer.style.height = maxY + 'px';
    edgesSvg.setAttribute('width', maxX);
    edgesSvg.setAttribute('height', maxY);
    edgesSvg.style.width = maxX + 'px';
    edgesSvg.style.height = maxY + 'px';

    nodes.forEach(n => {
        const p = nodes.find(x => x.id === n.parent);
        if (!p) return;

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const mode = current().layout;
        if (mode === 'down' || mode === 'radial') {
            const cx = o => o.x + NODE_W / 2;
            const cy = o => o.y + heights.get(o.id) / 2;
            const top = p.y + heights.get(p.id);
            const half = (top + n.y) / 2;

            path.setAttribute('d', mode === 'radial'
                ? `M${cx(p)},${cy(p)} L${cx(n)},${cy(n)}`
                : `M${cx(p)},${top} C${cx(p)},${half} ${cx(n)},${half} ${cx(n)},${n.y}`);
            path.setAttribute('class', 'tree-edge');
            path.style.stroke = branchColor(n);
            edgesSvg.append(path);
            return;
        }

        const right = n.x >= p.x;
        const x1 = p.x + (right ? NODE_W : 0);
        const x2 = n.x + (right ? 0 : NODE_W);
        const y1 = p.y + heights.get(p.id) / 2;
        const y2 = n.y + heights.get(n.id) / 2;
        const mid = (x1 + x2) / 2;

        path.setAttribute('d', `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`);
        path.setAttribute('class', 'tree-edge');
        path.style.stroke = branchColor(n);
        edgesSvg.append(path);
    });

    showNodeMenu(layer, elements.get(selected), maxX, maxY);
    layer.style.transform = `scale(${scale})`;
    canvas.scrollLeft = scrollLeft;
    canvas.scrollTop = scrollTop;
    $('#zoomValue').textContent = Math.round(scale * 100) + '%';
}

// TEMAS
function applyTheme(theme) {
    if (!THEMES.includes(theme)) theme = 'default';

    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);

    if ($('#themeSelect')) $('#themeSelect').value = theme;
}

function renderInspector() {
    let n = current().nodes.find(x => x.id === selected);
    let box = $('#inspectorBody');

    if (!n) {
        box.innerHTML = `
            <div class="empty">
                <b>⌖</b>
                <strong>Nenhum bloco selecionado</strong>
                <p>Escolha um bloco para editar ou criar subdivisões.</p>
            </div>
        `;

        return;
    }

    box.innerHTML = `
        <div class="field">
            <label>TÍTULO</label>
            <input id="editTitle" placeholder="Nova ideia" maxlength="90" value="${esc(n.title)}">
        </div>

        <div class="field">
            <label>DESCRIÇÃO</label>
            <textarea id="editNote" placeholder="Descreva essa ideia" maxlength="240">${esc(n.note || '')}</textarea>
        </div>

        <div class="field">
            <label>ETIQUETA</label>
            <input id="editTag" maxlength="25" placeholder="Ideia" value="${esc(n.tag || '')}">
        </div>

        <div class="field">
            <label>COR</label>

            <div class="colors">
                ${colors.map(c => `
                    <button class="color ${c} ${n.color === c ? 'active' : ''}" data-color="${c}"></button>
                `).join('')}
            </div>
        </div>

        <div class="actions">
            <button class="secondary" id="childBtn">＋ Filho</button>
            <button class="secondary" id="siblingBtn">＋ Irmão</button>
        </div>

        <div class="actions">
            <button class="secondary" id="deleteBtn">Excluir bloco</button>
        </div>
    `;

    [
        ['editTitle', 'title'],
        ['editNote', 'note'],
        ['editTag', 'tag']
    ].forEach(([el, key]) => {
        $('#' + el).oninput = e => {
            n[key] = e.target.value;

            renderTree();
            changed();
        };
    });

    $$('.color').forEach(b => {
        b.onclick = () => {
            n.color = b.dataset.color;

            renderTree();
            renderInspector();
            changed();
        };
    });

    $('#childBtn').onclick = () => addNode(n.id);
    $('#siblingBtn').onclick = () => addNode(n.parent);
    $('#deleteBtn').onclick = deleteNode;
}

function addNode(parent) {
    let n = {
        id: id(),
        parent,
        title: '',
        note: '',
        tag: '',
        color: 'violet',
        collapsed: false
    };

    current().nodes.push(n);

    if (parent) {
        let p = current().nodes.find(x => x.id === parent);

        if (p) {
            p.collapsed = false;
        }
    }

    selected = n.id;

    render();
    changed();

}

function deleteNode() {
    if (!selected) return;

    let ids = [selected, ...descendants(selected)];

    current().nodes = current().nodes.filter(
        n => !ids.includes(n.id)
    );

    selected = null;

    render();
    changed();

    notify('Bloco e suas subdivisões removidos.');
}

// Os eventos ficam na janela: soltar o botão sempre é detectado
function startDrag(e, nid) {
    if (e.button !== 0 || e.target.closest('button')) return;

    e.preventDefault(); // impede a seleção de texto e o arraste nativo
    document.activeElement?.blur();

    drag = { id: nid, x: e.clientX, y: e.clientY, moved: false };

    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', cancelDrag);
}

function stopListening() {
    window.removeEventListener('pointermove', moveDrag);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', cancelDrag);
}

function cancelDrag() {
    stopListening();
    document.body.classList.remove('dragging');
    drag = null;
    renderTree();
}

// Primeiro bloco sob o ponteiro, ignorando o que está sendo arrastado
function nodeAt(x, y, moving) {
    return document.elementsFromPoint(x, y)
        .map(el => el.closest('.tree-node'))
        .find(el => el && el.dataset.id !== moving);
}

function moveDrag(e) {
    if (!drag) return;

    // Botão já solto sem aviso do navegador: conclui agora
    if (e.pointerType === 'mouse' && e.buttons === 0) return endDrag(e);

    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;

    if (Math.abs(dx) + Math.abs(dy) > 7) drag.moved = true;
    if (!drag.moved) return;

    $(`.tree-node[data-id="${drag.id}"]`).classList.add('drag-source');
    document.body.classList.add('dragging');

    const target = nodeAt(e.clientX, e.clientY, drag.id);

    $$('.tree-node').forEach(x => x.classList.toggle('drop-target', x === target));
}

function endDrag(e) {
    if (!drag) return;

    stopListening();
    document.body.classList.remove('dragging');

    // O bloco arrastado vira filho daquele onde foi solto
    const source = drag.id;
    const wasMoved = drag.moved;
    const target = wasMoved ? nodeAt(e.clientX, e.clientY, source) : null;

    if (target) {
        const dest = target.dataset.id;

        if (!descendants(source).includes(dest)) {
            current().nodes.find(n => n.id === source).parent = dest;
            current().nodes.find(n => n.id === dest).collapsed = false;
            markParent(dest);
            notify('Bloco movido.');
        } else {
            notify('Não é possível mover um bloco para dentro dos próprios filhos.');
        }
    }

    selected = source;
    drag = null;

    render();
    if (target) changed();

    // Duplo clique: editar o título
    if (!wasMoved) {
        if (lastTap.id === source && Date.now() - lastTap.time < 350) editTitle();
        lastTap = { id: source, time: Date.now() };
    }
}

function editTitle() {
    editing = selected;
    document.body.classList.add('editing');
}

// ATALHOS (como no MindMapFlow)
document.addEventListener('keydown', e => {
    if (e.target.id === 'editTitle' && (e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        e.target.blur();
        return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' &&
        !e.target.closest('input, textarea')) {
        e.preventDefault();
        undo();
        return;
    }

    if ($('#editorView').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, button, a')) return;

    const n = current().nodes.find(x => x.id === selected);
    if (!n) return;

    const actions = {
        Tab: () => addNode(n.id),
        Enter: () => addNode(n.parent),
        F2: () => {
            editTitle();
            $('#editTitle')?.focus();
        },
        Delete: deleteNode,
        ' ': () => {
            n.collapsed = !n.collapsed;
            renderTree();
            changed();
        }
    };

    if (actions[e.key]) {
        e.preventDefault();
        actions[e.key]();
    }
});

// Arrastar o fundo move a visão (no celular o toque já faz isso)
$('#canvas').addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest('.tree-node, .toolbar, .node-menu')) return;

    e.preventDefault();

    const canvas = $('#canvas');
    const start = { x: e.clientX + canvas.scrollLeft, y: e.clientY + canvas.scrollTop };
    const move = ev => {
        canvas.scrollLeft = start.x - ev.clientX;
        canvas.scrollTop = start.y - ev.clientY;
    };
    const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', stop);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
});

function newMap() {
    let m = {
        id: id(),
        title: 'Novo mapa',
        nodes: []
    };

    maps.unshift(m);

    active = m.id;
    selected = null;

    render();
    changed();

    notify('Novo mapa criado.');
}

function view(v) {
    $('#editorView').hidden = v !== 'editor';
    $('#templatesView').hidden = v !== 'templates';

    $$('.nav').forEach(b => {
        b.classList.toggle('active', b.dataset.view === v);
    });
}

const samples = {
    project: [
        'Organização de projetos',
        [
            'Objetivos',
            'Planejamento',
            'Execução',
            'Recursos',
            'Cronograma',
            'Resultados'
        ]
    ],

    app: [
        'Desenvolvimento de aplicativos',
        [
            'Pesquisa',
            'Produto',
            'Interface',
            'Programação',
            'Testes',
            'Publicação'
        ]
    ],

    study: [
        'Mapa de estudos',
        [
            'Conceitos',
            'Contexto',
            'Características',
            'Exemplos',
            'Resumo',
            'Questões'
        ]
    ]
};

function template(k) {
    let [title, items] = samples[k];

    let root = {
        id: id(),
        parent: null,
        title,
        note: 'Objetivo central',
        tag: 'PROJETO',
        color: 'violet',
        collapsed: false
    };

    let nodes = [
        root,

        ...items.map((t, i) => ({
            id: id(),
            parent: root.id,
            title: t,
            note: 'Adicione detalhes aqui',
            tag: 'CATEGORIA',
            color: colors[i % 4],
            collapsed: false
        }))
    ];

    maps.unshift({
        id: id(),
        title,
        nodes
    });

    active = maps[0].id;
    selected = null;

    view('editor');
    render();
    changed();

    notify('Modelo criado.');
}

function exportJSON() {
    let blob = new Blob(
        [JSON.stringify(current(), null, 2)],
        { type: 'application/json' }
    );

    let a = document.createElement('a');

    a.href = URL.createObjectURL(blob);

    a.download = current().title.replace(
        /[^a-z0-9-_]/gi,
        '_'
    ) + '.json';

    a.click();

    URL.revokeObjectURL(a.href);
}

// EVENTOS

$('#newMap').onclick = newMap;

$('#addRoot').onclick = () => addNode(null);

$('#addChild').onclick = () => {
    selected
        ? addNode(selected)
        : notify('Selecione um bloco primeiro.');
};

$('#addSibling').onclick = () => {
    let n = current().nodes.find(x => x.id === selected);

    if (n) {
        addNode(n.parent);
    } else {
        notify('Selecione um bloco primeiro.');
    }
};

$('#collapseAll').onclick = () => {
    current().nodes.forEach(n => {
        if (current().nodes.some(x => x.parent === n.id)) {
            n.collapsed = true;
        }
    });

    renderTree();
    changed();
};

$('#expandAll').onclick = () => {
    current().nodes.forEach(n => {
        n.collapsed = false;
    });

    renderTree();
    changed();
};

$('#save').onclick = () => {
    save();
    notify('Mapa salvo neste dispositivo.');
};

$('#saveNow').onclick = () => {
    save();
    notify('Salvo.');
};

$('#mapTitle').oninput = e => {
    current().title = e.target.value;

    $('#crumbTitle').textContent = e.target.value;

    $('#mapList').querySelectorAll('.map-item').forEach(b => {
        if (b.dataset.id === active) {
            b.textContent = e.target.value;
        }
    });

    changed();
};

$('#export').onclick = exportJSON;

$('#zoomIn').onclick = () => setZoom(scale * 1.2);
$('#zoomOut').onclick = () => setZoom(scale / 1.2);

$$('.nav').forEach(b => {
    b.onclick = () => {
        view(b.dataset.view);
        $('#sidebar').classList.remove('open');
    };
});

$$('.template').forEach(b => {
    b.onclick = () => template(b.dataset.template);
});

$('#back').onclick = () => view('editor');

$('#menu').onclick = () => {
    $('#sidebar').classList.toggle('open');
};

if ($('#themeSelect')) $('#themeSelect').onchange = e => applyTheme(e.target.value);

window.addEventListener('resize', () => {
    if (!drag) renderTree();
});

function exportPng() {
    const nodes = $$('.tree-node');
    if (!nodes.length) return notify('O mapa está vazio.');

    const layer = $('#treeLayer');
    const out = document.createElement('canvas');
    out.width = parseFloat(layer.style.width) * 2;
    out.height = parseFloat(layer.style.height) * 2;

    const c = out.getContext('2d');
    c.scale(2, 2);
    c.fillStyle = getComputedStyle($('#canvas')).backgroundColor;
    c.fillRect(0, 0, out.width, out.height);
    c.lineWidth = 2;

    $$('#edges path').forEach(p => {
        c.strokeStyle = p.style.stroke;
        c.stroke(new Path2D(p.getAttribute('d')));
    });

    nodes.forEach(el => {
        const x = el.offsetLeft;
        const y = el.offsetTop;
        const style = getComputedStyle(el);

        c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--node');
        c.strokeStyle = style.borderColor;
        c.beginPath();
        c.rect(x, y, el.offsetWidth, el.offsetHeight);
        c.fill();
        c.stroke();

        c.fillStyle = style.color;
        el.querySelectorAll('.node-tag, .node-title, .node-note').forEach(t => {
            const s = getComputedStyle(t);
            c.font = `${s.fontWeight} ${s.fontSize} sans-serif`;

            let line = '';
            let ty = y + t.offsetTop + parseFloat(s.fontSize);

            t.textContent.split(' ').forEach(word => {
                if (line && c.measureText(line + ' ' + word).width > t.offsetWidth) {
                    c.fillText(line, x + t.offsetLeft, ty, t.offsetWidth);
                    line = word;
                    ty += parseFloat(s.fontSize) * 1.3;
                } else {
                    line = line ? line + ' ' + word : word;
                }
            });

            c.fillText(line, x + t.offsetLeft, ty, t.offsetWidth);
        });
    });

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = 'mindtree.png';
    a.click();
}

if ($('#exportPng')) $('#exportPng').onclick = exportPng;

// SÓ O MAPA: opções no bloco e um menu flutuante
let editing = null;

function showNodeMenu(layer, el, maxX, maxY) {
    if (editing !== selected || !el) {
        editing = null;
        document.body.classList.remove('editing');
    }
    if (!el) return;

    const n = current().nodes.find(x => x.id === selected);
    const menu = document.createElement('div');
    menu.className = 'node-menu';

    [
        ['＋ Irmão', () => addNode(n.parent)],
        ['＋ Filho', () => addNode(n.id)],
        ['✎ Editar', editTitle],
        ['🗑 Excluir', deleteNode]
    ].forEach(([label, action]) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = action;
        menu.append(b);
    });

    menu.style.left = el.style.left;
    menu.style.top = parseFloat(el.style.top) + el.offsetHeight + 8 + 'px';
    menu.style.transformOrigin = '0 0';
    menu.style.transform = `scale(${1 / Math.min(1, scale)})`;
    layer.append(menu);
    layer.style.width = maxX + 160 + 'px';
    layer.style.height = maxY + 60 + 'px';
}

function setupFocusLayout() {
    const toggle = document.createElement('button');
    toggle.className = 'fab';
    toggle.textContent = '☰';
    toggle.title = 'Menu';

    const panel = document.createElement('div');
    panel.className = 'panel';
    panel.hidden = true;

    const move = s => $$(s).forEach(el => panel.append(el));
    ['#mapTitle', '#mapList', '#newMap', '.nav', '#addRoot', '#collapseAll',
        '#expandAll', '.zoom', '#themeSelect', '#export', '#exportPng'].forEach(move);

    const undoButton = document.createElement('button');
    undoButton.className = 'secondary';
    undoButton.textContent = '↶ Desfazer';
    undoButton.onclick = undo;
    panel.append(undoButton);

    toggle.onclick = () => panel.hidden = !panel.hidden;
    document.body.append(toggle, panel);

    const done = document.createElement('button');
    done.className = 'primary done';
    done.textContent = 'Concluir';
    done.onclick = () => {
        editing = null;
        document.body.classList.remove('editing');
    };
    $('.inspector').append(done);

    // Clique no fundo fecha as opções
    const canvas = $('#canvas');
    let down = null;
    canvas.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
    canvas.addEventListener('click', e => {
        panel.hidden = true;
        if (e.target.closest('.tree-node, .node-menu') || !e.target.isConnected) return;
        if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return;
        selected = null;
        renderTree();
        renderInspector();
    });

    // Ctrl + roda do mouse: zoom
    canvas.addEventListener('wheel', e => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        setZoom(scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { passive: false });
}

setupFocusLayout();

// FORMATOS DE MAPA
function arrange(nodes, heights) {
    const mode = current().layout || 'right';
    if ($('#layoutSelect')) $('#layoutSelect').value = mode;
    if (mode === 'right') return layout(nodes, heights);

    const ids = new Set(nodes.map(n => n.id));
    const children = p => nodes.filter(n => n.parent === p);
    const roots = nodes.filter(n => !n.parent || !ids.has(n.parent));

    if (mode === 'down') layoutDown(roots, children, heights);
    else layoutRadial(roots, children, heights);

    // Centraliza na área visível
    const canvas = $('#canvas');
    const minX = Math.min(...nodes.map(n => n.x));
    const minY = Math.min(...nodes.map(n => n.y));
    const width = Math.max(...nodes.map(n => n.x + NODE_W)) - minX;
    const height = Math.max(...nodes.map(n => n.y + heights.get(n.id))) - minY;
    const dx = Math.max(40, (canvas.clientWidth / scale - width) / 2) - minX;
    const dy = Math.max(40, ((canvas.clientHeight - 50) / scale - height) / 2) - minY;

    nodes.forEach(n => {
        n.x += dx;
        n.y += dy;
    });
}

// Árvore: de cima para baixo
function layoutDown(roots, children, heights) {
    const gap = 26;
    const widths = new Map();
    const levels = [];
    const total = list =>
        list.reduce((t, k) => t + widths.get(k.id), 0) + gap * Math.max(0, list.length - 1);

    function measure(n, depth) {
        const kids = children(n.id);
        kids.forEach(k => measure(k, depth + 1));
        widths.set(n.id, Math.max(NODE_W, total(kids)));
        levels[depth] = Math.max(levels[depth] || 0, heights.get(n.id));
    }

    function place(n, depth, left) {
        const kids = children(n.id);
        let x = left + (widths.get(n.id) - total(kids)) / 2;

        n.x = left + (widths.get(n.id) - NODE_W) / 2;
        n.y = levels.slice(0, depth).reduce((t, h) => t + h + 80, 0);

        kids.forEach(k => {
            place(k, depth + 1, x);
            x += widths.get(k.id) + gap;
        });
    }

    roots.forEach(r => measure(r, 0));

    let left = 0;
    roots.forEach(r => {
        place(r, 0, left);
        left += widths.get(r.id) + gap * 2;
    });
}

// Todos os lados: o principal no centro e os ramos ao redor
function layoutRadial(roots, children, heights) {
    const leaves = n => children(n.id).reduce((t, k) => t + leaves(k), 0) || 1;
    const rings = [];

    function spread(list, depth, from, to) {
        const sum = list.reduce((t, n) => t + leaves(n), 0);

        list.forEach(n => {
            const size = (to - from) * leaves(n) / sum;
            (rings[depth] ||= []).push({ n, angle: from + size / 2 });
            spread(children(n.id), depth + 1, from, from + size);
            from += size;
        });
    }

    const single = roots.length === 1;
    if (single) rings[0] = [{ n: roots[0], angle: 0 }];
    spread(single ? children(roots[0].id) : roots, 1, -Math.PI, Math.PI);

    // Cada bloco se afasta do centro só o necessário para não sobrepor outro
    const placed = [];
    const radius = new Map();

    rings.forEach((ring, depth) => ring.forEach(({ n, angle }) => {
        let r = depth ? (radius.get(n.parent) || 0) + 160 : 0;
        const hits = () => placed.some(o =>
            Math.abs(o.x - n.x) < NODE_W + 24 &&
            n.y < o.y + heights.get(o.id) + 24 &&
            o.y < n.y + heights.get(n.id) + 24);

        do {
            n.x = r * 1.25 * Math.cos(angle);
            n.y = r * Math.sin(angle);
            r += 16;
        } while (hits());

        radius.set(n.id, r);
        placed.push(n);
    }));
}

function centerRoot() {
    const root = $('.tree-node.root');
    if (!root) return;

    const canvas = $('#canvas');
    const mode = current().layout || 'right';

    canvas.scrollLeft = mode === 'right' ? 0 :
        (root.offsetLeft + NODE_W / 2) * scale - canvas.clientWidth / 2;
    canvas.scrollTop = mode === 'down' ? 0 :
        (root.offsetTop + 50) * scale - canvas.clientHeight / 2;
}

// INSTRUÇÕES E FAQ, abaixo da área do mapa
function setupHelp() {
    const select = document.createElement('select');
    select.id = 'layoutSelect';
    select.className = 'secondary';
    select.setAttribute('aria-label', 'Formato do mapa');
    select.innerHTML = `
        <option value="right">Só para a direita</option>
        <option value="down">Árvore</option>
        <option value="radial">Para todos os lados</option>`;
    select.onchange = () => {
        current().layout = select.value;
        renderTree();
        centerRoot();
        changed();
    };
    $('.panel').prepend(select);

    const help = document.createElement('section');
    help.className = 'help';
    const faq = [
        ['Onde meus mapas ficam salvos?', 'Neste navegador, automaticamente. Limpar os dados do navegador apaga os mapas, então exporte cópias.'],
        ['Como faço uma cópia?', 'No menu ☰, exporte em JSON (dados do mapa) ou PNG (imagem).'],
        ['Juntei ou excluí sem querer. E agora?', 'Use Ctrl+Z ou o botão Desfazer no menu ☰.'],
        ['Como mudo o formato do mapa?', 'No menu ☰, escolha: só para a direita, árvore ou para todos os lados.'],
        ['Vai ter modelos prontos?', 'Sim, novas funções como essa estão planejadas.']
    ];
    help.innerHTML = `
        <h2>Como usar</h2>
        <ul>
            <li>Clique num bloco para criar um irmão ou filho, editar ou excluir.</li>
            <li>Arraste um bloco até outro: o arrastado vira filho.</li>
            <li>Use − e + no bloco para recolher ou expandir o ramo.</li>
            <li>Atalhos: Tab (filho), Enter (irmão), F2 (editar), Delete (excluir), Espaço (recolher).</li>
        </ul>
        <h2>Perguntas frequentes</h2>
        ${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}`;
    $('#editorView').append(help);

    for (let p = $('#canvas').parentElement; p && p !== document.body; p = p.parentElement) {
        p.classList.add('flow');
    }

    const link = document.createElement('button');
    link.className = 'secondary';
    link.textContent = '? Ajuda e FAQ';
    link.onclick = () => {
        $('.panel').hidden = true;
        view('editor');
        help.scrollIntoView({ behavior: 'smooth' });
    };
    $('.panel').append(link);
}

setupHelp();

// PÁGINA INICIAL: nome, slogan, barra do mapa e modelos prontos
function redo() {
    if (!redoStack.length) return notify('Nada para refazer.');

    undoStack.push(snapshot);
    snapshot = redoStack.pop();
    maps.splice(0, maps.length, ...JSON.parse(snapshot));
    if (!maps.some(m => m.id === active)) active = maps[0]?.id;
    selected = null;
    save();
    render();
}

// [nome, formato, central, { ramo: [subitens] }]
const READY = [
    ['Plano de estudos', 'right', 'Nome do curso', {
        'Matéria 1': ['Tópico', 'Tópico'],
        'Matéria 2': ['Tópico', 'Tópico'],
        'Matéria 3': ['Tópico', 'Tópico']
    }],
    ['Planejamento de projeto', 'down', 'Nome do projeto', {
        'Objetivo': ['Resultado esperado'],
        'Etapas': ['Etapa 1', 'Etapa 2'],
        'Prazos': ['Data de entrega']
    }],
    ['Brainstorming', 'radial', 'Tema central', {
        'Ideia 1': ['Detalhe'], 'Ideia 2': ['Detalhe'], 'Ideia 3': ['Detalhe'],
        'Ideia 4': ['Detalhe'], 'Ideia 5': ['Detalhe']
    }],
    ['Metas do ano', 'right', 'Minhas metas', {
        'Saúde': ['Meta', 'Próximo passo'],
        'Carreira': ['Meta', 'Próximo passo'],
        'Pessoal': ['Meta', 'Próximo passo']
    }]
];

function useReady([name, mode, center, branches]) {
    const block = (title, parent, color) =>
        ({ id: id(), parent, title, note: '', tag: '', color, collapsed: false });
    const root = block(center, null, 'violet');
    const nodes = [root];

    Object.entries(branches).forEach(([title, items], i) => {
        const branch = block(title, root.id, colors[i % colors.length]);
        nodes.push(branch, ...items.map(t => block(t, branch.id, branch.color)));
    });

    maps.unshift({ id: id(), title: name, layout: mode, nodes });
    active = maps[0].id;
    selected = null;

    view('editor');
    render();
    changed();
    $('.mapcard').scrollIntoView({ behavior: 'smooth' });
    centerRoot();
    notify('Modelo criado. Dê um duplo clique num bloco para escrever o nome.');
}

function setupHome() {
    const make = (tag, className, html) => {
        const el = document.createElement(tag);
        el.className = className;
        el.innerHTML = html;
        return el;
    };

    const hero = make('header', 'hero', `
        <h1>MindTree</h1>
        <p class="slogan">Plante uma ideia e veja ela ramificar.</p>
        <p>Criador de mapas mentais grátis para organizar estudos, projetos e metas.
        Toque num bloco para criar ramificações, arraste para reorganizar e exporte
        em PNG. Sem cadastro: seus mapas ficam salvos neste navegador.</p>`);
    $('#editorView').prepend(hero);

    const canvas = $('#canvas');
    canvas.parentElement.classList.add('mapcard');

    const bar = make('div', 'mapbar', '');
    const button = (text, title, action, className = '') => {
        const b = make('button', className, text);
        b.title = title;
        b.setAttribute('aria-label', title);
        b.onclick = action;
        bar.append(b);
    };
    bar.append($('.fab'));
    button('↶', 'Desfazer', undo);
    button('↷', 'Refazer', redo);
    button('⤓ Exportar', 'Exportar PNG', exportPng, 'export-main');
    canvas.before(bar, $('.panel'));

    const models = make('section', 'models', '<h2>Modelos prontos</h2><div></div>');
    READY.forEach(model => {
        const card = make('button', '',
            `<strong>${model[0]}</strong><small>${Object.keys(model[3]).slice(0, 3).join(' · ')}</small>`);
        card.onclick = () => useReady(model);
        models.lastElementChild.append(card);
    });
    $('.help').before(models);
}

setupHome();

// ZOOM: mantém o centro da tela no lugar
function setZoom(value) {
    const canvas = $('#canvas');
    const x = (canvas.scrollLeft + canvas.clientWidth / 2) / scale;
    const y = (canvas.scrollTop + canvas.clientHeight / 2) / scale;

    scale = Math.min(2, Math.max(0.1, value));
    renderTree();

    canvas.scrollLeft = x * scale - canvas.clientWidth / 2;
    canvas.scrollTop = y * scale - canvas.clientHeight / 2;
}

// Ajusta o zoom para o mapa inteiro aparecer
function fitMap() {
    const boxes = () => $$('.tree-node').map(el => [
        el.offsetLeft, el.offsetTop,
        el.offsetLeft + el.offsetWidth, el.offsetTop + el.offsetHeight
    ]);
    const bounds = () => {
        const b = boxes();
        return [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...b.map(x => x[i])));
    };
    if (!$('.tree-node')) return;

    const canvas = $('#canvas');
    let [x1, y1, x2, y2] = bounds();

    scale = Math.max(0.1, Math.min(1,
        (canvas.clientWidth - 40) / (x2 - x1),
        (canvas.clientHeight - 140) / (y2 - y1)));
    selected = null;
    renderTree();
    renderInspector();

    [x1, y1, x2, y2] = bounds();
    canvas.scrollLeft = (x1 + x2) / 2 * scale - canvas.clientWidth / 2;
    canvas.scrollTop = 50 + (y1 + y2) / 2 * scale - canvas.clientHeight / 2;
}

function setupZoom() {
    const box = document.createElement('div');
    box.className = 'zoombar';

    [['−', 'Diminuir', () => setZoom(scale / 1.2)],
     ['+', 'Aumentar', () => setZoom(scale * 1.2)],
     ['⛶ Ver tudo', 'Ver o mapa inteiro', fitMap]
    ].forEach(([text, title, action]) => {
        const b = document.createElement('button');
        b.textContent = text;
        b.title = title;
        b.onclick = action;
        box.append(b);
    });
    $('.mapcard').append(box);

    // Pinça com dois dedos
    const canvas = $('#canvas');
    const distance = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    let pinch = null;

    canvas.addEventListener('touchstart', e => {
        if (e.touches.length !== 2) return;
        if (drag) cancelDrag();
        pinch = { distance: distance(e.touches), scale };
    });
    canvas.addEventListener('touchmove', e => {
        if (!pinch || e.touches.length !== 2) return;
        e.preventDefault();
        setZoom(pinch.scale * distance(e.touches) / pinch.distance);
    }, { passive: false });
    canvas.addEventListener('touchend', () => pinch = null);
}

setupZoom();

// Limpa os textos padrão de blocos criados antes
maps.forEach(m => m.nodes.forEach(n => {
    if (n.title === 'Nova ideia') n.title = '';
    if (n.note === 'Descreva esta ideia') n.note = '';
    if (n.tag === 'IDEIA' || !n.tag?.trim()) n.tag = '';
}));
save();

// INICIALIZAÇÃO

applyTheme(localStorage.getItem(THEME_KEY));

try {
    maps = JSON.parse(localStorage.getItem(KEY) || '[]');
} catch {
    maps = [];
}

if (!maps.length) {
    maps = [starter()];
    save();
}

active = maps[0].id;

render();

// Recalcula as alturas depois que as fontes carregam
document.fonts?.ready.then(renderTree);
