'use strict';

const {plan, biblioteca, fotos, lanzamiento, miniaturas} = globalThis.INTERVALO_CATALOGO;
const $ = id => document.getElementById(id);
const screen = $('vista');
const dialog = $('ficha');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const normalize = value => value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const fromDisk = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('intervalo.' + key)) ?? fallback; }
  catch { return fallback; }
};
const toDisk = (key, value) => {
  try { localStorage.setItem('intervalo.' + key, JSON.stringify(value)); } catch {}
};
const caption = (tag, title) => `<span class="over">${esc(tag)}</span><h1>${esc(title)}</h1>`;
const button = (text, attributes, cl = '') => `<button type="button" class="${cl}" ${attributes}>${esc(text)}</button>`;
const entries = [
  ...plan.map(d => ({...d, key: 'p-'+d.id})),
  ...biblioteca.map(d => ({...d, media:d, key:'b-'+d.id})),
];
const byKey = new Map(entries.map(d => [d.key, d]));
const ready = plan.filter(d => d.media).length;
const collections = {
  lanzamiento: lanzamiento.map(key => byKey.get(key)),
  plan: entries.filter(item => item.key.startsWith('p-')),
  biblioteca: entries.filter(item => item.key.startsWith('b-')),
};
let queue = fromDisk('sesion', []);
let history = fromDisk('historial', []);
if (!Array.isArray(queue)) queue = [];
if (!Array.isArray(history)) history = [];
queue = [...new Set(queue)].filter(key => byKey.get(key)?.media);
history = history.filter(item => item && typeof item.title === 'string' && typeof item.date === 'string');
let state = {tab:'hoy', source:'lanzamiento', query:'', group:'', offset:24, withVideo:false};
let workout = null;
let tickInterval = 0;
let toastTimeout = 0;

const tabs = [
  ['hoy','⌂','Hoy'], ['ejercicios','◇','Ejercicios'], ['sesion','▷','Sesión'], ['progreso','≋','Progreso'],
];
const photo = (family, n) => fotos.filter(f => f.familia === family)[n]?.archivo;
const posterFallbacks = new Map(miniaturas.celdas.map(cell => [cell.video,cell]));
function posterStyle(media) {
  const cell = media && posterFallbacks.get(media.id);
  if (!cell) return '';
  const x = 100 * cell.columna / (miniaturas.columnas-1);
  const y = 100 * cell.fila / (miniaturas.filas-1);
  return ` style="background-image:url('${esc(cell.archivo)}');background-size:${miniaturas.columnas*100}% ${miniaturas.filas*100}%;background-position:${x}% ${y}%"`;
}
function installImageFallbacks(root) {
  root.querySelectorAll('img').forEach(img => {
    const hide = () => { img.hidden = true; };
    img.addEventListener('error', hide, {once:true});
    if (img.complete && img.naturalWidth === 0) hide();
  });
}
function toast(text) {
  clearTimeout(toastTimeout);
  const note = $('aviso');
  note.textContent = text;
  note.classList.add('activo');
  toastTimeout = setTimeout(() => note.classList.remove('activo'), 1300);
}
function card(row) {
  const added = queue.includes(row.key);
  const photo = row.media?.poster;
  return `<article class="card"><button type="button" class="open" data-detalle="${row.key}"><div class="thumb"${posterStyle(row.media)}><i aria-hidden="true">${row.media?'▷':'◇'}</i>${photo?`<img alt="" loading="lazy" src="${esc(photo)}">`:''}</div><div class="copy"><small>${esc(row.grupo)}</small><b>${esc(row.nombre)}</b><span class="flag ${row.media?'':'pending'}">${row.media?'Ver demostración':'Video pendiente'}</span></div></button>${row.media?button(added?'✓ En tu sesión':'+ Añadir',`data-agregar="${row.key}" aria-pressed="${added}"`,'add'):''}</article>`;
}
function totals(list) {
  return `<div class="totals">${list.map(([amount,label])=>`<div class="total"><b>${amount}</b><span>${esc(label)}</span></div>`).join('')}</div>`;
}
function home() {
  const cover = photo('bienvenida', 0);
  const picked = collections.lanzamiento.slice(0,6);
  return caption('Intervalo','Hoy') + `<section class="hero">${cover?`<img alt="" src="${esc(cover)}">`:''}<div><span class="over">Biblioteca de movimiento</span><h2>Entrena a tu ritmo</h2><p>Mira la demostración, arma tu sesión y lleva el registro.</p><a class="btnlink" href="#ejercicios">Ver ejercicios ↗</a></div></section>` +
    totals([[lanzamiento.length,'Ejercicios de lanzamiento'],[ready,'Originales con video'],[history.length,'Registros locales']]) +
    `<section class="section"><h2>Explora los movimientos</h2></section><div class="grid">${picked.map(card).join('')}</div>`;
}
function exercises() {
  return caption('Catálogo de movimiento','Ejercicios') +
    `<div class="segments">${button('Lanzamiento','data-fuente="lanzamiento" aria-pressed="true"')}${button('Catálogo original','data-fuente="plan" aria-pressed="false"')}${button('Biblioteca de video','data-fuente="biblioteca" aria-pressed="false"')}</div><div class="filters"><input type="search" id="buscar" aria-label="Buscar ejercicio" placeholder="Buscar ejercicio" value="${esc(state.query)}"><select id="grupo" aria-label="Filtrar por grupo"></select>${button('Solo con video','data-video-filtro aria-pressed="false"','video-filter')}</div><p class="small results" id="resultado" role="status"></p><div class="grid" id="lista"></div><div class="section" id="paginacion"></div>`;
}
function filter(resetGroups = false) {
  const source = collections[state.source];
  const select = $('grupo');
  if (resetGroups) {
    select.replaceChildren(new Option('Todos los grupos',''));
    [...new Set(source.map(d => d.grupo))].forEach(g => select.add(new Option(g,g)));
    select.value = state.group;
  }
  const query = normalize(state.query.trim());
  const matches = source.filter(d => (!state.withVideo || d.media) && (!state.group || state.group === d.grupo) &&
    (!query || normalize(`${d.nombre} ${d.grupo}`).includes(query)));
  const note = state.source === 'lanzamiento' ? ' · Todos con video' : state.source === 'plan' && !state.withVideo ? ` · ${matches.filter(item => item.media).length} con video` : '';
  $('resultado').textContent = `${matches.length} ${matches.length===1?'ejercicio':'ejercicios'}${note}`;
  $('lista').innerHTML = matches.slice(0,state.offset).map(card).join('');
  $('paginacion').innerHTML = matches.length > state.offset ? button('Ver más','data-mas') : '';
  screen.querySelectorAll('[data-fuente]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fuente===state.source));
  screen.querySelector('[data-video-filtro]').setAttribute('aria-pressed',state.withVideo);
  installImageFallbacks($('lista'));
}
function session() {
  const records = queue.map(key => byKey.get(key));
  return caption('Temporizador de entrenamiento','Tu sesión') + `<p class="lede">24 segundos de trabajo y 12 de descanso entre ejercicios.</p>` +
    (records.length
      ? `<ol class="queue">${records.map(row=>`<li><div><b>${esc(row.nombre)}</b><br><span>${esc(row.grupo)}</span></div>${button('Quitar',`data-agregar="${row.key}"`)}</li>`).join('')}</ol>${button('Iniciar sesión','data-empezar','primary')}`
      : '<div class="focus-text"><p>Añade los ejercicios que quieras entrenar desde el catálogo.</p></div><a class="btnlink" href="#ejercicios">Explorar ejercicios</a>');
}
function progress() {
  const count = history.filter(d => d.type==='sesion').length;
  return caption('Historial de este dispositivo','Progreso') +
    `<div class="section">${totals([[count,'Sesiones completas'],[history.length-count,'Series registradas'],[queue.length,'Ejercicios en tu sesión']])}</div>` +
    (history.length ? `<ol class="queue">${history.map(d=>`<li><b>${esc(d.title)}</b><span>${esc(new Date(d.date).toLocaleDateString('es'))}</span></li>`).join('')}</ol>` : '<p class="lede">Aquí verás tus sesiones y las series que registres.</p>');
}
function render() {
  const requested = location.hash.slice(1);
  state.tab = tabs.some(([key])=>key===requested) ? requested : 'hoy';
  $('nav').innerHTML = tabs.map(([id, icon, name]) =>
    `<a href="#${id}" ${id===state.tab?'aria-current="page"':''}><i aria-hidden="true">${icon}</i>${name}</a>`).join('');
  screen.innerHTML = ({hoy:home, ejercicios:exercises, sesion:session, progreso:progress})[state.tab]();
  if (state.tab==='ejercicios') filter(true);
  installImageFallbacks(screen);
}
function show(title, markup) {
  dialog.innerHTML = `<header class="sheet-title"><h2 id="ficha-titulo">${esc(title)}</h2>${button('×','data-cerrar aria-label="Cerrar"')}</header>${markup}`;
  if (!dialog.open) dialog.showModal();
}
function attachVideo(record, autoplay) {
  const video = dialog.querySelector('video');
  const message = dialog.querySelector('.media-message');
  if (!video) return;
  let externalAttempted = false;
  video.addEventListener('error', () => {
    if (record.origen && !externalAttempted) {
      externalAttempted = true;
      video.removeAttribute('poster');
      video.src = record.origen;
      return;
    }
    video.hidden = true;
    message.textContent = 'El video no está disponible. Instala el paquete de medios para reproducirlo localmente.';
  });
  video.src = record.archivo;
  if (autoplay && !reducedMotion.matches) video.play().catch(()=>{});
}
function videoMarkup(record) {
  return `<div class="media"><video loop muted playsinline controls preload="metadata" poster="${esc(record.poster)}"></video><p class="media-message" role="status"></p></div>`;
}
function openExercise(key) {
  const row = byKey.get(key);
  if (!row) return;
  if (!row.media) {
    show(row.nombre, `<div class="focus-text"><p>Esta variante todavía está pendiente de filmación o revisión.</p></div><p>${esc(row.indicacion)}</p>`);
    return;
  }
  const {media} = row;
  const inQueue = queue.includes(key);
  show(row.nombre, videoMarkup(media) + `<p class="detail">${esc(row.indicacion)}</p><div>${media.equipo.map(s=>`<span class="chip">${esc(s)}</span>`).join('')}</div><p class="small detail">${esc(media.fuente)}</p><div class="row-controls ficha-buttons">${button('Registrar serie',`data-registrar="${key}"`,'primary')}${button(inQueue?'✓ En tu sesión':'+ Añadir a sesión',`data-agregar="${key}" aria-pressed="${inQueue}"`)}</div>`);
  attachVideo(media, true);
}
function log(type,title) {
  history.unshift({type,title,date:new Date().toISOString()});
  toDisk('historial',history);
}
function time(ms) {
  const seconds = Math.max(0,Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`;
}
function stop() { clearInterval(tickInterval); tickInterval = 0; workout = null; }
function begin() {
  const steps=[];
  queue.forEach((key,i)=>{
    if (i>0) steps.push({row:null,duration:12000});
    steps.push({row:byKey.get(key),duration:24000});
  });
  if (!steps.length) return;
  stop();
  workout = {steps,index:0,running:true,end:0,remaining:0,skipped:false};
  showStep();
  tickInterval = setInterval(tick,100);
}
function showStep() {
  const w=workout, step=w.steps[w.index];
  w.remaining=step.duration;
  w.end=performance.now()+step.duration;
  show(step.row?.nombre || 'Descanso', `<p class="small">Bloque ${w.index+1} de ${w.steps.length}</p>` +
    (step.row ? videoMarkup(step.row.media) : '<div class="focus-text"><p>Prepara el espacio para el siguiente movimiento.</p></div>') +
    `<div class="clock" id="reloj">${time(step.duration)}</div><div class="track"><i id="barra" style="width:0"></i></div><div class="row-controls">${button(w.running?'Pausar':'Reanudar','data-pausar','primary')}${button('Siguiente','data-siguiente')}</div>`);
  if (step.row) attachVideo(step.row.media,w.running);
}
function advance(completedBlock = false) {
  if (!workout) return;
  if (!completedBlock && workout.steps[workout.index].row) workout.skipped = true;
  if (++workout.index<workout.steps.length) return showStep();
  const completed = !workout.skipped;
  if (completed) log('sesion','Sesión de Intervalo');
  stop();
  show(completed ? 'Sesión registrada' : 'Vista de sesión finalizada',
    completed ? '<p class="detail">Tu entrenamiento ya aparece en Progreso.</p>' :
      '<p class="detail">La sesión se cerró con ejercicios omitidos.</p>');
}
function tick() {
  if (!workout?.running || !dialog.open) return;
  const remaining = Math.max(0,workout.end - performance.now());
  $('reloj').textContent = time(remaining);
  $('barra').style.width = (100 * (1 - remaining/workout.steps[workout.index].duration)) + '%';
  if (!remaining) advance(true);
}
function togglePause(button) {
  if (!workout) return;
  const video = dialog.querySelector('video');
  if (workout.running) {
    workout.remaining = Math.max(0,workout.end-performance.now());
    workout.running = false; button.textContent='Reanudar'; video?.pause();
  } else {
    workout.running=true; workout.end=performance.now()+workout.remaining;
    button.textContent='Pausar';
    if (!reducedMotion.matches) video?.play().catch(()=>{});
  }
}

document.addEventListener('click', event => {
  const el=event.target.closest('button');
  if (!el) return;
  const d=el.dataset;
  if ('cerrar' in d) dialog.close();
  if (d.fuente) {
    state.source=d.fuente; state.group=''; state.offset=24; filter(true);
  }
  if ('videoFiltro' in d) { state.withVideo=!state.withVideo; state.offset=24; filter(); }
  if ('mas' in d) { state.offset+=24; filter(); }
  if (d.detalle) openExercise(d.detalle);
  if (d.agregar && byKey.get(d.agregar)?.media) {
    const added = !queue.includes(d.agregar);
    queue = added ? [...queue,d.agregar] : queue.filter(key=>key!==d.agregar);
    toDisk('sesion',queue);
    if (state.tab==='sesion') render();
    else document.querySelectorAll(`[data-agregar="${d.agregar}"]`).forEach(b=>{
      b.textContent=added?'✓ En tu sesión':'+ Añadir';
      b.setAttribute('aria-pressed',added);
    });
    toast(added?'Añadido a tu sesión':'Quitado de la sesión');
  }
  if (d.registrar && byKey.get(d.registrar)?.media) {log('serie',byKey.get(d.registrar).nombre);toast('Serie registrada');}
  if ('empezar' in d) begin();
  if ('pausar' in d) togglePause(el);
  if ('siguiente' in d) advance();
});
screen.addEventListener('input',event=>{if(event.target.id==='buscar'){state.query=event.target.value;state.offset=24;filter();}});
screen.addEventListener('change',event=>{if(event.target.id==='grupo'){state.group=event.target.value;state.offset=24;filter();}});
dialog.addEventListener('close',()=>{stop();dialog.replaceChildren();if (state.tab==='progreso') render();});
addEventListener('hashchange',()=>{if(dialog.open)dialog.close();render();scrollTo(0,0);screen.focus({preventScroll:true});});
render();
