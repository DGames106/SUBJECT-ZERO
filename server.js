const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');

const web = http.createServer((q, r) => {
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'index.html')).pipe(r);
});
const wss = new WebSocketServer({ server: web, maxPayload: 30000 });

// Mapa: a união dos retângulos é a área caminhável. [x,y,l,a,nome]
const MAP = [
  [900,600,600,400,'Refeitório'], [900,100,600,300,'Administração'], [150,150,500,350,'Biologia'],
  [150,1100,500,350,'Engenharia'], [1750,150,500,350,'Segurança'], [1750,1100,500,350,'Contenção'],
  [1140,400,120,200], [650,240,250,120], [1500,240,250,120], [340,500,120,600],
  [1940,500,120,600], [650,1210,1100,120], [1140,1000,120,210],
  [600,650,200,300,'Enfermaria'], [460,740,140,120], [800,740,100,120],
  [1600,650,200,300,'Arquivo'], [1500,740,100,120], [1800,740,140,120],
  [950,1420,500,160,'Depósito'], [1140,1330,120,90],
  // ala leste
  [2250,240,300,120], [2550,150,500,350,'Laboratório'], [2060,740,190,120], [2250,650,300,300,'Dormitório'], [2550,740,190,120],
  [2740,500,120,600], [2250,1210,300,120], [2550,1100,500,350,'Núcleo'],
  // ala sul
  [340,1450,120,350], [150,1800,500,350,'Estufa'], [650,1910,300,120], [1140,1580,120,220], [950,1800,500,350,'Lavanderia'],
  [1450,1910,300,120], [1940,1450,120,350], [1750,1800,500,350,'Garagem'], [2250,1910,300,120], [2740,1450,120,350], [2550,1800,500,350,'Necrotério'],
  [5000,600,700,450,'Sala de Espera']
];
const lobbySpot = () => ({ x: 5160 + crypto.randomInt(380), y: 760 + crypto.randomInt(220) });
// objetos sólidos [x,y,largura,altura], nas mesmas posições do desenho
const SOLID = [
  [965,678,90,44],[1345,678,90,44],[965,888,90,44],[1345,888,90,44],
  [950,290,110,46],[1320,150,110,46],[1320,240,110,46],[908,345,34,28],[1458,112,34,28],[1452,195,36,30],
  [185,290,50,100],[260,290,50,100],[335,290,50,100],[558,168,44,36],[163,448,34,26],[603,278,34,26],
  [170,1125,140,37],[490,1125,140,37],[475,1375,120,55],[170,1218,40,90],
  [1860,165,272,96],[1764,178,32,26],[2202,372,36,32],
  [1800,1330,100,100],[1930,1330,100,100],[2060,1330,100,100],
  [620,665,90,40],[620,895,90,40],[1620,665,160,35],[1620,900,160,35],
  [5040,620,140,40],[5520,620,140,40],
  [2650,290,110,46],[2850,290,110,46],[2750,1230,100,100],
  [2270,665,60,90],[2470,665,60,90],[2270,850,60,90],[2470,850,60,90],
  [200,1900,110,50],[200,2020,110,50],[480,1840,110,50],
  [1000,2090,60,50],[1075,2090,60,50],[1150,2090,60,50],[1225,2090,60,50],
  [1890,2050,220,80],[2640,1860,60,100],[2900,1860,60,100],[2900,2030,60,100],
  [980,1470,60,60],[1360,1500,60,60],[1300,1440,60,60]
];
// tarefas: [nome, x, y, minijogo, modelo 3D]
// minijogos: 0 ordem, 1 ponteiro, 2 código, 3 fios, 4 segurar, 5 repetir luzes, 6 limpar, 7 disjuntores, 8 pesar
const ST = [
  ['Carimbar relatórios',960,160,0,'prancheta'],['Restaurar servidor',1440,340,1,'tela'],['Alimentar a gosma',210,210,2,'gosma'],['Centrifugar amostra',590,440,0,'frascos'],
  ['Calibrar reator',210,1390,1,'reator'],['Soldar tubulação',590,1160,4,'engrenagem'],['Revisar câmeras',2190,210,0,'camera'],['Trocar crachás',1810,440,1,'cracha'],
  ['Trancar a cela 7',2190,1390,2,'cadeado'],['Pesar o espécime',1810,1160,8,'balanca'],
  ['Limpar as mesas',930,965,6,'balde'],['Organizar remédios',770,920,0,'remedio'],['Decorar o arquivo secreto',1640,860,5,'tela'],['Equilibrar a carga',1080,1550,8,'balanca'],
  ['Sequenciar DNA',2610,210,5,'frascos'],['Ajustar o microscópio',2990,440,1,'tela'],['Religar os disjuntores',2610,1390,7,'painel'],['Resfriar o núcleo',2990,1160,4,'reator'],
  ['Trocar lençóis suspeitos',2400,690,6,'balde'],['Sintonizar o rádio',2400,920,1,'radio'],['Regar a planta carnívora',590,2090,4,'planta'],['Separar sementes',210,1850,0,'planta'],
  ['Lavar manchas de sangue',1010,1860,6,'balde'],['Programar a lavadora',1390,2090,2,'painel'],['Ligar os fios da van',1810,1860,3,'painel'],['Encher os pneus',2190,2090,4,'engrenagem'],
  ['Etiquetar gavetas',2610,2090,3,'cracha'],['Pesar órgãos',2990,1860,8,'balanca']
].map(([name,x,y,tipo,mod], id) => ({ id, name, x, y, tipo, mod }));
const BUTTON = { x: 1200, y: 800 }, FIX = { luz: { x: 400, y: 1130 }, bio: { x: 400, y: 180 } };

// hora da destruição (ms de jogo): a partir dela as anomalias podem virar monstro
const DOOM = 420000, MONSTRO = 60000, liberado = R => R.played >= (R.cfg.doom || DOOM);

const rooms = new Map();
const inside = (x, y) => MAP.some(([a,b,w,h]) => x >= a && x <= a+w && y >= b && y <= b+h);
const free = (x, y) => inside(x-12, y) && inside(x+12, y) && inside(x, y-12) && inside(x, y+12) && !SOLID.some(([a,b,w,h]) => x > a-16 && x < a+w+16 && y > b-12 && y < b+h+12);
// mesma sala ou corredor
const sameArea = (a, b) => MAP.some(([x,y,w,h]) => [a,b].every(p => p.x >= x && p.x <= x+w && p.y >= y && p.y <= y+h));
const dist = (a, b) => Math.hypot(a.x-b.x, a.y-b.y);
const wall = (a, b) => { for (let i=1;i<16;i++) if (!inside(a.x+(b.x-a.x)*i/16, a.y+(b.y-a.y)*i/16)) return true; return false; };
const send = (p, m) => p.ws?.readyState === 1 && p.ws.send(JSON.stringify(m));
const all = (R, m) => R.players.forEach(p => send(p, m));
const shuffle = a => { for (let i=a.length-1;i>0;i--) { const j = crypto.randomInt(i+1); [a[i],a[j]] = [a[j],a[i]]; } return a; };

// o que um jogador consegue ver (vale para humanos e bots)
function enxerga(R, me, q) {
  if (!(sameArea(me,q) || (dist(me,q) < 500 && !wall(me,q)))) return false;
  if (R.sab?.type !== 'luz' || me.role === 'anomalia' || !me.alive || dist(me,q) < 150) return true;
  // no apagão, a lanterna revela o que está na frente
  const d = dist(me,q);
  return me.lamp !== false && !me.bot && d < 420 && ((q.x-me.x)*Math.sin(me.yaw||0) + (q.y-me.y)*Math.cos(me.yaw||0)) / d > .85 && !wall(me,q);
}
function start(R) {
  R.players.forEach(p => { Object.assign(p, { m: null, monUsou: false, kills: 0, fugaAt: 0, cacaAt: 0 }); });
  R.played = 0;
  R.players.forEach(p => { p.mon = false; p.monAt = 0; if (!p.ws && !p.bot) R.players.delete(p.id); p.path = p.goal = null; p.wait = 0; });
  const list = shuffle([...R.players.values()]);
  const nA = Math.min(R.cfg.anomalies, Math.floor((list.length-1)/2));
  list.forEach((p, i) => Object.assign(p, {
    role: i < nA ? 'anomalia' : i === nA && list.length >= 6 ? 'cobaia' : 'funcionario',
    alive: true, x: 1080 + (i%8)*35, y: 700 + Math.floor(i/8)*200, task: null, voted: null,
    cd: Date.now()+15000, meetings: 1, tasks: shuffle(ST.map(s => s.id)).slice(0, R.cfg.tasks || 4).map(id => ({ id, done: false }))
  }));
  Object.assign(R, { phase: 'jogo', bodies: [], sab: null, sabCd: Date.now()+20000 });
  all(R, { t: 'log', text: 'IA do Complexo: “Turno iniciado. Todos aqui são perfeitamente humanos.”' });
}

function end(R, text) {
  R.phase = 'fim'; R.until = Date.now() + 9000; R.sab = null;
  R.result = { text, roles: [...R.players.values()].map(p => ({ name: p.name, role: p.role, alive: p.alive, done: p.tasks.filter(t => t.done).length })) };
}

function check(R) {
  if (R.phase === 'lobby' || R.phase === 'fim') return;
  const ps = [...R.players.values()], vivos = ps.filter(p => p.alive);
  const a = vivos.filter(p => p.role === 'anomalia').length;
  const work = ps.filter(p => p.role === 'funcionario').flatMap(p => p.tasks);
  if (!a) end(R, 'Funcionários venceram: anomalias contidas.');
  else if (a >= vivos.length - a) end(R, 'Anomalias venceram: o turno foi devorado.');
  else if (work.every(t => t.done)) end(R, 'Funcionários venceram: procedimentos concluídos.');
}

function meeting(R, why, corpo) {
  analisar(R, corpo);
  Object.assign(R, { phase: 'reuniao', until: Date.now() + 90000, bodies: [], sab: null });
  R.players.forEach(p => { p.mon = false; p.voted = null; p.task = null; p.dx = p.dy = 0; });
  all(R, { t: 'log', text: why });
}

function tally(R) {
  const n = {};
  R.players.forEach(p => { if (p.alive && p.voted) n[p.voted] = (n[p.voted]||0) + 1; });
  const [first, second] = Object.entries(n).sort((a,b) => b[1]-a[1]);
  const out = first && first[0] !== 'skip' && first[1] !== second?.[1] ? R.players.get(first[0]) : null;
  R.phase = 'jogo';
  R.players.forEach(p => { p.cd = Date.now() + R.cfg.cooldown*1000; p.monAt = Date.now() + 3000 + crypto.randomInt(5000); });
  if (!out) return all(R, { t: 'log', text: 'Ninguém foi contido. A IA finge estar aliviada.' });
  out.alive = false;
  all(R, { t: 'log', text: `${out.name} foi trancado na câmara de descarte.` });
  if (out.role === 'cobaia') end(R, `${out.name} (Cobaia) venceu: queria ser descartado.`);
}

// enquanto houver monstro solto: luzes piscando, sem botão e sem reportar corpos
const surto = R => [...R.players.values()].some(p => p.alive && p.mon);
function destransformar(R, p) {
  testemunhar(R, p, null, true);
  Object.assign(p, { mon: false, path: null, goal: null, cd: Date.now() + R.cfg.cooldown*1000 });
  if (!surto(R)) all(R, { t: 'log', text: 'IA: “Energia estável. O que quer que fosse, voltou a parecer gente.”' });
}

function action(R, p, m) {
  const now = Date.now();
  if (m.t === 'move') { let x = +m.dx || 0, y = +m.dy || 0; const n = Math.max(1, Math.hypot(x,y)); p.dx = x/n; p.dy = y/n; }
  else if (m.t === 'lamp') p.lamp = p.lamp === false;
  else if (m.t === 'talk') p.talk = !!m.on;
  else if (m.t === 'rtc') { const q = R.players.get(m.to); if (q) send(q, { t: 'rtc', from: p.id, data: m.data }); }
  else if (m.t === 'mira') { p.yaw = +m.y || 0; p.pitch = Math.max(-1.45, Math.min(1.45, +m.p || 0)); }
  else if (m.t === 'look' && (R.phase === 'lobby' || R.phase === 'fim')) { p.color = /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : p.color; p.hat = ''; if (/^\d{1,2}(\.\d{1,2}){5}$/.test(m.skin)) p.skin = m.skin; }
  else if (m.t === 'chat') {
    const text = String(m.text||'').slice(0,160);
    if (R.phase === 'reuniao' && p.alive) ouvir(R, p, text);
    R.players.forEach(q => { if (R.phase === 'lobby' || R.phase === 'fim' || (p.alive && R.phase === 'reuniao') || (!p.alive && !q.alive)) send(q, { t: 'log', text: `${p.alive?'':'[morto] '}${p.name}: ${text}` }); });
  }
  else if (m.t === 'start' && p.id === R.host && (R.phase === 'lobby' || R.phase === 'fim')) {
    R.cfg = { max: Math.min(16, Math.max(4, +m.max||12)), anomalies: Math.min(3, Math.max(1, +m.anomalies||2)), cooldown: 25, tasks: Math.min(12, Math.max(1, +m.tasks||4)), doom: Math.min(20, Math.max(1, +m.doom||7))*60000, range: Math.min(450, Math.max(150, +m.range||350)) };
    R.pub = !!m.pub;
    if ([...R.players.values()].filter(q => q.ws || q.bot).length >= 4) start(R); else send(p, { t: 'log', text: 'São necessários pelo menos 4 jogadores.' });
  }
  else if ((m.t === 'addbot' || m.t === 'delbot') && p.id === R.host && R.phase === 'lobby') {
    if (m.t === 'addbot') addBot(R); else R.players.delete([...R.players.values()].reverse().find(q => q.bot)?.id);
  }
  else if (m.t === 'ban' && p.id === R.host && (R.phase === 'lobby' || R.phase === 'fim') && m.id !== p.id) {
    const q = R.players.get(m.id); if (!q) return;
    if (q.uid) (R.banned ||= new Set()).add(q.uid);
    send(q, { t: 'error', text: 'Você foi banido desta sala.' }); q.ws?.close(); R.players.delete(q.id);
    R.players.forEach(o => send(o, { t: 'reset', id: q.id }));
  }
  else if (R.phase === 'reuniao' && m.t === 'vote' && p.alive && !p.voted && (m.id === 'skip' || R.players.get(m.id)?.alive)) p.voted = m.id;
  else if (R.phase !== 'jogo') return;
  else if (m.t === 'use') {
    if (R.sab && p.alive && dist(p, FIX[R.sab.type]) < 90) { R.sab = null; return all(R, { t: 'log', text: `${p.name} resolveu a sabotagem.` }); }
    const s = p.tasks.find(t => !t.done && dist(p, ST[t.id]) < 80);
    if (s && !p.task) p.task = { id: s.id, from: now };
  }
  else if (m.t === 'cancel') p.task = null;
  else if (m.t === 'done') {
    // o servidor confere: tarefa aberta, tempo mínimo e jogador ainda perto
    if (p.task && now - p.task.from > 1500 && dist(p, ST[p.task.id]) < 80) { p.tasks.find(t => t.id === p.task.id).done = true; p.task = null; }
  }
  else if (!p.alive) return;
  else if (m.t === 'transform' && p.role === 'anomalia') {
    if (p.mon) return destransformar(R, p);
    if (p.monUsou || !liberado(R)) return;
    if (!surto(R)) all(R, { t: 'log', text: 'IA: “Contenção rompida. Botão e rádios fora do ar. Corram.”' });
    p.mon = p.monUsou = true; p.monFim = R.played + MONSTRO; testemunhar(R, p);
  }
  else if (m.t === 'kill' && p.role === 'anomalia' && (p.mon || now > p.cd)) {
    const q = [...R.players.values()].find(q => q.alive && q.role !== 'anomalia' && dist(p,q) < 70 && !wall(p,q));
    if (q) { q.alive = false; q.task = null; send(q, { t: 'morte', by: { name: p.mon ? 'um monstro' : p.name, color: p.color, hat: p.hat } }); p.kills++; p.cd = now + R.cfg.cooldown*1000; R.bodies.push({ x: q.x, y: q.y, name: q.name, color: q.color, skin: q.skin, id: q.id, t: now }); testemunhar(R, p, q); }
  }
  else if (m.t === 'report' && !surto(R)) { const b = R.bodies.find(b => dist(p,b) < 110); if (b) meeting(R, `${p.name} encontrou o que sobrou de ${b.name}.`, b); }
  else if (m.t === 'meeting' && !surto(R) && p.meetings && !R.sab && dist(p,BUTTON) < 110) { p.meetings--; meeting(R, `${p.name} apertou o botão de emergência.`); }
  else if (m.t === 'sab' && p.role === 'anomalia' && !R.sab && now > R.sabCd && FIX[m.type]) {
    R.sab = { type: m.type, until: now + 45000 }; R.sabCd = now + 70000;
    all(R, { t: 'log', text: m.type === 'luz' ? 'IA: “Falha de energia. Conserto na Engenharia.”' : 'IA: “Vazamento biológico! 45 s para conter na Biologia.”' });
  }
}

// ===== BOTS =====
const pick = a => a[crypto.randomInt(a.length)];
const NOMES = ['Zeca','Bolota','Pipoca','Dr. Nabo','Juju','Tonho','Meleca','Sardinha','Cleide','Faísca','Paçoca','Valdir','Mingau','Gosmênia','Parafuso','Kiko'];
const CORES = ['#ff5e5e','#ffa13d','#ffe14d','#7ce06a','#4de1d2','#5aa0ff','#9d7bff','#ff7ac8','#c98a5a','#e8e8f0'];
function addBot(R) {
  if (R.players.size >= (R.cfg.max || 16)) return;
  const used = [...R.players.values()].map(p => p.name), name = pick(NOMES.filter(n => !used.includes(n + ' 🤖')));
  const id = 'bot-' + crypto.randomUUID().slice(0,6), skin = [2,6,11,10,6,5].map(n => crypto.randomInt(n)).join('.');
  R.players.set(id, { id, skin, bot: true, name: name + ' 🤖', color: pick(CORES), hat: '', ...lobbySpot(), dx: 0, dy: 0, alive: true, tasks: [] });
}
// caminho até o destino, desviando de paredes e objetos (busca em largura numa grade)
const cache = new Map();
const livre = (k, x, y) => { let v = cache.get(k); if (v === undefined) cache.set(k, v = free(x, y)); return v; };
function route(from, to) {
  const C = 20, key = (x,y) => x + ',' + y, start = [Math.round(from.x/C), Math.round(from.y/C)];
  const prev = new Map([[key(...start), null]]), queue = [start];
  for (let i = 0; i < queue.length && i < 20000; i++) {
    const [x,y] = queue[i];
    if (Math.hypot(x*C - to.x, y*C - to.y) < 55) {
      const path = []; for (let c = [x,y]; c; c = prev.get(key(...c))) path.unshift({ x: c[0]*C, y: c[1]*C });
      return path;
    }
    for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const n = [x+a, y+b], k = key(...n);
      if (!prev.has(k) && livre(k, n[0]*C, n[1]*C)) { prev.set(k, [x,y]); queue.push(n); }
    }
  }
  return [];
}
function walk(p) {
  let left = p.mon ? 14 : 11;
  if (p.path?.[0]) p.yaw = Math.atan2(p.path[0].x - p.x, p.path[0].y - p.y) || p.yaw;
  while (p.path?.length && left > 0) {
    const n = p.path[0], d = dist(p, n);
    if (d <= left) { p.x = n.x; p.y = n.y; p.path.shift(); left -= d; }
    else { p.x += (n.x-p.x)/d*left; p.y += (n.y-p.y)/d*left; left = 0; }
  }
}
const room = p => MAP.find(([x,y,w,h,n]) => n && p.x >= x && p.x <= x+w && p.y >= y && p.y <= y+h)?.[4] || 'um corredor';
const nome = q => q.name.replace(' 🤖', '');
const mente = p => p.m ||= { vistos: {}, ev: {}, ouvi: {}, at: 0 };
function nota(p, id, s, why) {
  const e = mente(p).ev[id] ||= { s: 0, peso: 0, why: '' };
  e.s += s; if (s > e.peso) { e.peso = s; e.why = why; }
}
const botsVivos = R => [...R.players.values()].filter(p => p.bot && p.alive);
// viu um ataque ou uma transformação: prova direta
function testemunhar(R, autor, vitima, voltou) {
  if (autor.mon && vitima) return; // monstro não tem nome: ninguém sabe quem é
  botsVivos(R).forEach(b => {
    if (b === autor || b === vitima || b.role === 'anomalia' || !enxerga(R, b, autor) || (vitima && !enxerga(R, b, vitima))) return;
    nota(b, autor.id, 200, vitima ? `EU VI ${nome(autor)} matar ${nome(vitima)} em ${room(vitima)}!` : `EU VI ${nome(autor)} ${voltou ? 'deixar de ser' : 'virar'} um monstro em ${room(autor)}!`);
  });
}
// guarda onde cada um foi visto (últimos 90 s)
function observar(R, p, now) {
  const m = mente(p); if (now < m.at) return; m.at = now + 500;
  R.players.forEach(q => {
    if (q === p || !q.alive || q.mon || !enxerga(R, p, q)) return;
    const v = m.vistos[q.id] ||= []; v.push({ x: q.x, y: q.y, t: now });
    while (now - v[0].t > 90000) v.shift();
  });
}
// ao achar um corpo, cada bot cruza o que viu com o local e a hora da morte
function analisar(R, c) {
  botsVivos(R).forEach(p => {
    const m = mente(p); m.ouvi = {};
    Object.values(m.ev).forEach(e => { if (e.peso < 100) { e.s /= 2; e.peso /= 2; } });
    if (!c) return;
    const vit = (m.vistos[c.id] || []).at(-1);
    R.players.forEach(q => {
      if (q === p || !q.alive) return;
      const v = m.vistos[q.id] || [], agora = v.filter(a => Math.abs(a.t - c.t) < 8000);
      if (agora.some(a => dist(a,c) < 220)) nota(p, q.id, 45, `Vi ${nome(q)} perto do corpo em ${room(c)}, bem na hora.`);
      else if (agora.some(a => dist(a,c) > 450)) nota(p, q.id, -40, '');
      if (vit && c.t - vit.t < 20000 && v.some(a => Math.abs(a.t - vit.t) < 600 && dist(a,vit) < 160)) nota(p, q.id, 25, `Vi ${nome(q)} junto com ${c.name.replace(' 🤖','')} pouco antes.`);
    });
  });
}
const limpa = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9,.;!? ]/g, '').trim();
// entende o chat da reunião: quem está sendo acusado ou defendido
function ouvir(R, autor, texto) {
  const vivos = [...R.players.values()].filter(q => q.alive);
  if (/\bfui eu\b/.test(limpa(texto))) return; // defesa própria: o nome citado é só vocativo
  for (const frase of limpa(texto).split(/[,;!]|\.\s|\bmas\b/)) {
    const citados = vivos.filter(q => { const n = limpa(nome(q)).replace(/[.?]/g, ''); return n && ` ${frase.replace(/[.?]/g, '')} `.includes(` ${n} `); });
    let w = 18;
    if (/inocente|\bconfio|limpo|comigo|longe|\bnao (foi|e|era|acho|vi|voto|votem)\b/.test(frase)) w = -20;
    else if (/matar|matou|matando|atac|virar|virou|transform|monstro|anomalia|\bfoi (o|a)\b/.test(frase)) w = 45;
    else if (/perto|junto|suspeit|\bsus\b|estranh|desconfi|\bvot|culpa|ment|corpo/.test(frase)) w = 30;
    for (const alvo of citados) {
      if (alvo === autor) continue;
      botsVivos(R).forEach(b => {
        if (b === autor) return;
        const m = mente(b);
        (m.ouvi[alvo.id] ||= {})[autor.id] = w;
        m.ultima = Date.now();
        if (w < 30 || m.respondeu === R.until) return;
        let r = '';
        if (b === alvo) r = `Não fui eu, ${nome(autor)}! Eu estava em ${room(b)}.`;
        else if (b.role !== 'anomalia' && m.ev[alvo.id]?.s < 0) { r = `Não bate: vi ${nome(alvo)} longe dali.`; nota(b, autor.id, 20, `${nome(autor)} está acusando sem bater com o que vi.`); }
        if (r) { m.respondeu = R.until; m.resposta = { text: r, alvo: b === alvo ? '' : alvo.id, at: Date.now() + 1500 + crypto.randomInt(3000) }; }
      });
    }
  }
}
// escolhe o voto pelas provas próprias + o que foi dito
function julgar(R, p) {
  const m = mente(p), anom = p.role === 'anomalia';
  const notas = [...R.players.values()].filter(q => q !== p && q.alive && !(anom && q.role === 'anomalia')).map(q => {
    let s = anom ? 0 : m.ev[q.id]?.s || 0;
    for (const [de, w] of Object.entries(m.ouvi[q.id] || {})) s += w * (!anom && m.ev[de]?.s >= 40 ? .2 : 1);
    // anomalia revida em quem a acusa (ou ao parceiro)
    if (anom) R.players.forEach(a => { if (a.role === 'anomalia' && m.ouvi[a.id]?.[q.id] > 0) s += 25; });
    return { q, s };
  }).sort((a,b) => b.s - a.s);
  const [a, b] = notas;
  return a && a.s >= (anom ? 18 : 40) && a.s !== b?.s ? a : null;
}
// no máximo 6 falas de bot por reunião, 2 por suspeito e uma a cada 5 s. false = tentar de novo depois
const papo = R => R.papo?.id === R.until ? R.papo : (R.papo = { id: R.until, n: 0, at: 0, ditos: {} });
function falar(R, p, text, alvo) {
  const c = papo(R), now = Date.now();
  if (c.n >= 6 || (alvo && c.ditos[alvo] >= 2)) return true;
  if (now < c.at) return false;
  c.n++; c.at = now + 5000; if (alvo) c.ditos[alvo] = (c.ditos[alvo] || 0) + 1;
  action(R, p, { t: 'chat', text });
  return true;
}
function think(R, p, now) {
  const others = [...R.players.values()].filter(q => q !== p && q.alive);
  if (R.phase === 'reuniao') {
    p.path = null;
    if (!p.alive) return;
    const m = mente(p);
    if (p.meet !== R.until) {
      // quem tem prova forte fala primeiro; quem não viu nada fica calado
      const j = p.role !== 'anomalia' && julgar(R, p), e = j && m.ev[j.q.id];
      p.fala = e?.why && e.s >= 20 ? { text: e.why, alvo: j.q.id } : null;
      Object.assign(p, { meet: R.until, sayAt: now + (e?.s >= 100 ? 2000 : 6000) + crypto.randomInt(6000), voteAt: now + 28000 + crypto.randomInt(15000) });
    }
    if (p.fala && now > p.sayAt && falar(R, p, p.fala.text, p.fala.alvo)) p.fala = null;
    if (m.resposta && now > m.resposta.at && falar(R, p, m.resposta.text, m.resposta.alvo)) m.resposta = null;
    if (!papo(R).n && now > R.until - 72000 && !crypto.randomInt(100)) falar(R, p, 'Não vi nada dessa vez. Alguém tem alguma pista?');
    // espera a discussão esfriar antes de votar
    if (!p.voted && now > p.voteAt && (now - (m.ultima || 0) > 5000 || now > R.until - 15000)) action(R, p, { t: 'vote', id: julgar(R, p)?.q.id || 'skip' });
    return;
  }
  if (R.phase !== 'jogo') {
    if (!p.path?.length && !crypto.randomInt(80)) p.path = route(p, lobbySpot());
    if (now > (R.papoAt || 0) && !crypto.randomInt(900) && (R.papoAt = now + 60000)) action(R, p, { t: 'chat', text: pick(['bora jogar!', 'eu não sou a anomalia, já aviso', 'alguém viu meu crachá?', 'inicia aí, host', 'oi gente']) });
    return walk(p);
  }
  if (p.alive) observar(R, p, now);
  const perigo = surto(R);
  if (perigo && p.alive && p.role !== 'anomalia') {
    // foge do monstro: entre alguns destinos, o caminho que passa mais longe dele
    const mon = others.filter(q => q.mon && enxerga(R, p, q)).sort((a,b) => dist(p,a) - dist(p,b))[0];
    if (mon) {
      if (now > p.fugaAt) {
        p.fugaAt = now + 2500; p.wait = 0;
        const risco = c => Math.min(...c.slice(0,25).map(n => dist(n, mon)));
        const op = [pick(ST), pick(ST), pick(ST), pick(ST)].map(s => ({ s, c: route(p, s) })).filter(o => o.c.length).sort((a,b) => risco(b.c) - risco(a.c))[0];
        if (op) { p.goal = { x: op.s.x, y: op.s.y }; p.path = op.c; }
      }
      return walk(p);
    }
  }
  if (p.alive && p.role !== 'anomalia' && !perigo) {
    const b = R.bodies.find(b => enxerga(R, p, b));
    if (b) {
      if (dist(p,b) < 100) return action(R, p, { t: 'report' });
      if (p.goal !== b) { p.goal = b; p.path = route(p, b); p.wait = 0; }
      return walk(p);
    }
  }
  if (p.alive && p.role === 'anomalia') {
    const near = others.filter(q => sameArea(p,q)), victim = near.find(q => q.role !== 'anomalia' && dist(p,q) < 65);
    // só ataca se ninguém estiver olhando
    if (victim && (p.mon || (now > p.cd && !others.some(q => q !== victim && q.role !== 'anomalia' && enxerga(R, q, p))))) { action(R, p, { t: 'kill' }); p.path = null; p.goal = null; }
    // vira monstro assim que chega a hora; depois de uma reunião, espera alguns segundos
    if (liberado(R) && !p.monUsou && now > (p.monAt || 0)) action(R, p, { t: 'transform' });
    if (!crypto.randomInt(600)) action(R, p, { t: 'sab', type: pick(['luz','bio']) });
    if (p.mon) { // caça quem estiver à vista; sem ninguém, vagueia
      const alvo = others.filter(q => q.role !== 'anomalia' && enxerga(R, p, q)).sort((a,b) => dist(p,a) - dist(p,b))[0];
      if (alvo ? now > p.cacaAt : !p.path?.length) { p.cacaAt = now + 400; p.goal = null; p.path = route(p, alvo || pick(ST)); }
      return walk(p);
    }
  }
  if (R.sab && p.alive && p.role !== 'anomalia' && p.name < 'M') {
    const f = FIX[R.sab.type];
    if (dist(p,f) < 85) return action(R, p, { t: 'use' });
    if (p.goal !== f) { p.goal = f; p.path = route(p, f); p.wait = 0; }
    return walk(p);
  }
  if (p.path?.length) return walk(p);
  const task = p.goal?.task;
  if (p.goal && dist(p, p.goal) < 80) {
    p.wait ||= now + 3000 + crypto.randomInt(4000);
    if (now < p.wait) return;
    if (task) task.done = true;
  }
  p.wait = 0;
  const next = p.tasks.find(t => !t.done), s = next ? ST[next.id] : pick(ST);
  p.goal = { x: s.x, y: s.y, task: next }; p.path = route(p, s);
}

wss.on('connection', ws => {
  let R, p;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    if (p) return p.ws === ws && R.players.has(p.id) && action(R, p, m);
    if (m.t !== 'join') return;
    let code = String(m.code||'').toUpperCase().slice(0,5);
    if (m.mode === 'create') { do code = crypto.randomBytes(3).toString('hex').slice(0,5).toUpperCase(); while (rooms.has(code)); rooms.set(code, { code, players: new Map(), phase: 'lobby', cfg: { max: 16, range: 350 }, pub: false, bodies: [] }); }
    if (m.mode === 'quick') code = [...rooms.values()].find(r => r.pub && r.phase === 'lobby' && r.players.size < r.cfg.max)?.code;
    R = rooms.get(code);
    if (!R) return ws.send(JSON.stringify({ t: 'error', text: 'Sala não encontrada. Confira o código ou crie uma.' }));
    const uid = String(m.uid||'').slice(0,40);
    if (R.banned?.has(uid)) { R = null; return ws.send(JSON.stringify({ t: 'error', text: 'Você foi banido desta sala.' })); }
    p = [...R.players.values()].find(q => q.token === m.token);
    if (p && R.phase === 'lobby' && p.ws?.readyState === 1) p = null;
    if (p) { p.ws?.close(4000); R.players.forEach(q => q !== p && send(q, { t: 'reset', id: p.id })); }
    else {
      // gente de verdade tem prioridade sobre bot
      if (R.phase === 'lobby' && R.players.size >= R.cfg.max) R.players.delete([...R.players.values()].find(q => q.bot)?.id);
      if (R.phase !== 'lobby' || R.players.size >= R.cfg.max) { R = null; return ws.send(JSON.stringify({ t: 'error', text: 'Sala cheia ou partida em andamento.' })); }
      p = { uid, id: crypto.randomUUID().slice(0,8), token: crypto.randomUUID(), name: String(m.name||'Cobaia').slice(0,14), color: '#7ce0b0', hat: '', ...lobbySpot(), dx: 0, dy: 0, alive: true, tasks: [] };
      action(R, p, { ...m, t: 'look' });
      R.players.set(p.id, p); R.host ||= p.id;
    }
    p.ws = ws;
    send(p, { t: 'welcome', id: p.id, token: p.token, code: R.code, map: MAP, stations: ST, fix: FIX, button: BUTTON, solid: SOLID });
  });
  ws.on('close', () => {
    if (!p || p.ws !== ws) return;
    p.ws = null; p.dx = p.dy = 0;
    R.players.forEach(q => send(q, { t: 'reset', id: p.id }));
    if (R.phase === 'lobby') R.players.delete(p.id);
    if (R.host === p.id) R.host = [...R.players.values()].find(q => q.ws)?.id;
  });
});

setInterval(() => rooms.forEach(R => {
  const now = Date.now(), ps = [...R.players.values()];
  if (ps.some(p => p.ws)) R.empty = 0; else if (now - (R.empty ||= now) > 120000) return rooms.delete(R.code);
  R.host ||= ps.find(p => p.ws)?.id;
  if (R.phase === 'fim' && now > R.until) {
    R.phase = 'lobby'; R.bodies = [];
    ps.forEach(p => { if (!p.ws && !p.bot) R.players.delete(p.id); p.path = p.goal = null; Object.assign(p, { alive: true, mon: false, role: null, tasks: [], task: null }, lobbySpot()); });
  }
  if (R.phase === 'jogo') R.played += 50;
  ps.forEach(p => { if (R.phase === 'jogo' && p.mon && (!p.alive || R.played >= p.monFim)) destransformar(R, p); });
  if (R.phase !== 'reuniao') ps.forEach(p => {
    if (p.task && (p.dx || p.dy)) p.task = null;
    const k = p.mon ? 16 : 13;
    if (free(p.x + p.dx*k, p.y)) p.x += p.dx*k;
    if (free(p.x, p.y + p.dy*k)) p.y += p.dy*k;
  });
  ps.forEach(p => p.bot && R.phase !== 'fim' && think(R, p, Date.now()));
  if (R.phase === 'jogo' && R.sab && now > R.sab.until) {
    if (R.sab.type === 'bio') end(R, 'Anomalias venceram: falha irreversível.'); else R.sab = null;
  }
  if (R.phase === 'reuniao' && (now > R.until || ps.every(p => !p.alive || (!p.ws && !p.bot) || p.voted))) tally(R);
  check(R);

  // Quem ouve quem, decidido no servidor
  const open = R.phase === 'lobby' || R.phase === 'fim';
  const gain = (to, from) => {
    if (open) return 1;
    if (!from.alive) return to.alive ? 0 : 1;
    if (R.phase === 'reuniao' || !to.alive) return to.alive || R.phase === 'reuniao' ? 1 : Math.max(0, 1 - dist(to,from)/R.cfg.range);
    return Math.max(0, 1 - dist(to,from)/R.cfg.range) * (wall(to,from) ? 0.25 : 1);
  };
  const solto = Math.max(0, ...ps.map(p => R.phase === 'jogo' && p.alive && p.mon ? Math.ceil((p.monFim - R.played)/1000) : 0));
  const g = new Map(ps.map(a => [a.id, new Map(ps.filter(b => b !== a).map(b => [b.id, gain(a,b)]))]));
  ps.forEach(me => {
    const sees = q => enxerga(R, me, q);
    send(me, {
    t: 'state', clock: Math.floor((R.played || 0)/1000), doom: (R.cfg.doom || DOOM)/1000, surto: solto, phase: R.phase, host: R.host, max: R.cfg.max, left: Math.ceil((R.until - now)/1000) || 0,
    me: { alive: me.alive, role: me.role, tasks: me.tasks, busy: me.task ? me.task.id : null, voted: me.voted, kills: me.kills || 0, monUsou: !!me.monUsou, monResta: me.mon ? Math.max(0, Math.ceil((me.monFim - R.played)/1000)) : 0,
      cd: me.mon ? 0 : Math.max(0, Math.ceil((me.cd - now)/1000)) || 0 },
    sab: R.sab?.type, result: R.phase === 'fim' || R.phase === 'lobby' ? R.result : null,
    bodies: R.bodies.filter(b => !me.alive || sees(b)),
    // posições distantes não são enviadas (dificulta trapaça)
    players: ps.map(q => {
      const playing = R.phase === 'jogo' || R.phase === 'reuniao';
      // fantasmas só aparecem para mortos
      const see = !playing || q === me || !me.alive || (q.alive && (R.phase === 'reuniao' || sees(q)));
      return { id: q.id, name: q.name, color: q.color, hat: q.hat, on: !!q.ws, alive: R.phase === 'jogo' && me.alive && q !== me ? true : q.alive,
        x: see ? q.x : null, y: see ? q.y : null, talk: see && q.talk, mon: see && !!q.mon, skin: q.skin, yaw: see ? q.yaw : null, pitch: see ? q.pitch : 0, lamp: q.lamp !== false, mate: me.role === 'anomalia' && q.role === 'anomalia' };
    }),
    hear: Object.fromEntries(g.get(me.id)),
    to: ps.filter(q => q !== me && g.get(q.id).get(me.id) > 0).map(q => q.id)
    });
  });
}), 50);

// se a porta estiver ocupada (outra janela do jogo aberta), usa a próxima
let port = +process.env.PORT || 3000;
wss.on('error', () => {});
module.exports = new Promise(resolve => {
  web.on('error', e => { if (e.code !== 'EADDRINUSE') throw e; web.listen(++port); });
  web.on('listening', () => { console.log('SUBJECT ZERO em http://localhost:' + port); resolve(port); });
  web.listen(port);
});
