const $ = s => document.querySelector(s);
const canvas = $('#canvas'), ctx = canvas.getContext('2d');

let notes = JSON.parse(localStorage.getItem('notes') || '[]');
let current = null, tool = 'pen', drawing = false, stroke = null;
let redoStack = [], penSeen = false;

const save = () => localStorage.setItem('notes', JSON.stringify(notes));

function newNote() {
  const n = { id: Date.now(), title: 'Untitled', strokes: [], updated: Date.now() };
  notes.unshift(n); save(); openNote(n.id);
}

function openNote(id) {
  current = notes.find(n => n.id === id);
  redoStack = [];
  $('#title').value = current.title;
  renderList(); redraw();
}

function renderList() {
  const q = $('#search').value.toLowerCase();
  const ul = $('#noteList'); ul.innerHTML = '';
  notes.filter(n => n.title.toLowerCase().includes(q)).forEach(n => {
    const li = document.createElement('li');
    li.textContent = n.title || 'Untitled';
    if (current && n.id === current.id) li.className = 'active';
    li.onclick = () => openNote(n.id);
    ul.appendChild(li);
  });
}

function resize() {
  const r = canvas.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  canvas.width = r.width * d; canvas.height = r.height * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  redraw();
}

function drawStroke(s) {
  const p = s.points; if (!p.length) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = s.tool === 'highlighter' ? s.size * 3 : s.size;
  if (s.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000'; ctx.lineWidth = s.size * 4;
  } else {
    ctx.strokeStyle = s.color;
    if (s.tool === 'highlighter') ctx.globalAlpha = 0.3;
  }
  ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
  if (p.length === 1) ctx.lineTo(p[0][0] + 0.01, p[0][1]);
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
    ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
  }
  if (p.length > 1) ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
  ctx.stroke(); ctx.restore();
}

function redraw() {
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  if (current) current.strokes.forEach(drawStroke);
}

const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

canvas.addEventListener('pointerdown', e => {
  if (!current) return;
  if (e.pointerType === 'pen') penSeen = true;
  if (e.pointerType === 'touch' && penSeen) return; // palm rejection
  canvas.setPointerCapture(e.pointerId);
  drawing = true; redoStack = [];
  stroke = { tool, color: $('#color').value, size: +$('#size').value, points: [pos(e)] };
  current.strokes.push(stroke); redraw();
});

canvas.addEventListener('pointermove', e => {
  if (!drawing) return;
  (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).forEach(ev => stroke.points.push(pos(ev)));
  redraw();
});

const end = () => {
  if (!drawing) return;
  drawing = false; current.updated = Date.now(); save();
};
canvas.addEventListener('pointerup', end);
canvas.addEventListener('pointercancel', end);

document.querySelectorAll('.tool').forEach(b => b.onclick = () => {
  tool = b.dataset.tool;
  document.querySelectorAll('.tool').forEach(x => x.classList.toggle('active', x === b));
});

$('#undo').onclick = () => { if (current.strokes.length) { redoStack.push(current.strokes.pop()); save(); redraw(); } };
$('#redo').onclick = () => { if (redoStack.length) { current.strokes.push(redoStack.pop()); save(); redraw(); } };
$('#clear').onclick = () => { if (confirm('Clear this page?')) { current.strokes = []; save(); redraw(); } };
$('#newNote').onclick = newNote;
$('#search').oninput = renderList;
$('#title').oninput = e => { current.title = e.target.value; save(); renderList(); };

$('#delete').onclick = () => {
  if (!confirm('Delete this note?')) return;
  notes = notes.filter(n => n.id !== current.id); save();
  notes.length ? openNote(notes[0].id) : newNote();
};

$('#export').onclick = () => {
  const t = document.createElement('canvas'); t.width = canvas.width; t.height = canvas.height;
  const c = t.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, t.width, t.height);
  c.drawImage(canvas, 0, 0);
  t.toBlob(b => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = (current.title || 'note') + '.png'; a.click();
  });
};

window.addEventListener('resize', resize);
notes.length ? openNote(notes[0].id) : newNote();
resize();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
