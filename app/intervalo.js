'use strict';

const {plan, biblioteca, lanzamiento, miniaturas} = globalThis.INTERVALO_CATALOGO;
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

const experience = globalThis.IntervaloPantallas;
const nutrition = globalThis.IntervaloNutricion;
const tabs = [
  ['hoy','⌂','Hoy'], ['clases','▷','Clases'], ['actividad','≋','Actividad'], ['perfil','◎','Perfil'],
];
const emptyFilters = () => ({duration:null, gear:null, intensity:null, zone:null, coach:null});
const availableClasses = keys => Array.isArray(keys) ? keys.filter(key => Object.hasOwn(experience.classData,key)) : [];
const defaultPlan = {days:[0,2,4],duration:1,types:['strength','stretch']};
const storedPlan = fromDisk('plan-clases', null);
const normalizedPlan = storedPlan && {
  days:Array.isArray(storedPlan.days) ? storedPlan.days.filter(n => Number.isInteger(n) && n>=0 && n<7) : [],
  duration:[0,1,2].includes(storedPlan.duration) ? storedPlan.duration : 1,
  types:availableClasses(storedPlan.types),
};
const validPlan = normalizedPlan?.days.length && normalizedPlan.types.length ? normalizedPlan : null;
const ui = {
  day:(new Date().getDay()+6)%7, trend:0, historyFilter:0, classQuery:'', filters:emptyFilters(), yoga:0, library:0,
  saved:availableClasses(fromDisk('clases-guardadas', [])),
  recentClasses:availableClasses(fromDisk('clases-recientes', [])),
  preferences:availableClasses(fromDisk('preferencias', ['strength','yoga','cycle'])),
  trainingPlan:validPlan, planDraft:structuredClone(validPlan || defaultPlan),
  intervals:{warmup:5,work:3,rest:2,repeat:4,cooldown:5,...fromDisk('intervalos', {})},
  summary:null,
};
let classWorkout = null;
let activity = null;
let activeTimer = 0;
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
  const count = history.filter(d => d.type==='sesion'||d.type==='clase').length;
  const sets = history.filter(d => d.type==='serie').length;
  return caption('Historial de este dispositivo','Progreso') +
    `<div class="section">${totals([[count,'Sesiones completas'],[sets,'Series registradas'],[queue.length,'Ejercicios en tu sesión']])}</div>` +
    (history.length ? `<ol class="queue">${history.map(d=>`<li><b>${esc(d.title)}</b><span>${esc(new Date(d.date).toLocaleDateString('es'))}</span></li>`).join('')}</ol>` : '<p class="lede">Aquí verás tus sesiones y las series que registres.</p>');
}
const legacy = {ejercicios:['Clases',exercises], sesion:['Clases',session], progreso:['Actividad',progress]};
function render(refocus) {
  const [requested, rawId=''] = location.hash.slice(1).split('/');
  let id = '';
  try { id = decodeURIComponent(rawId); } catch {}
  const routes = {...legacy,...experience.screens,...nutrition.screens};
  state.tab = Object.hasOwn(routes,requested) ? requested : 'hoy';
  nutrition.beforeRender(state.tab);
  const [area, view] = routes[state.tab];
  $('area').textContent = area;
  $('nav').innerHTML = tabs.map(([key, icon, name]) =>
    `<a href="#${key}" ${area===name?'aria-current="page"':''}><i aria-hidden="true">${icon}</i>${name}</a>`).join('');
  const classTime = classTiming();
  const context = {...ui,history,workout:classWorkout,step:classWorkout?.steps[classWorkout.index],
    ...classTime,activity,runningSeconds:activitySeconds()};
  screen.className = 'vista-' + state.tab;
  screen.innerHTML = view(context,id);
  if (state.tab==='ejercicios') filter(true);
  installImageFallbacks(screen);
  const video = $('video-clase');
  if (video && context.step?.media) {
    video.controls = classWorkout.running && reducedMotion.matches;
    bindVideo(context.step.media,video,$('media-clase-error'),classWorkout.running);
  }
  if (refocus) screen.querySelector(refocus)?.focus({preventScroll:true});
}
function show(title, markup) {
  dialog.innerHTML = `<header class="sheet-title"><h2 id="ficha-titulo">${esc(title)}</h2>${button('×','data-cerrar aria-label="Cerrar"')}</header>${markup}`;
  if (!dialog.open) dialog.showModal();
}
function attachVideo(record, autoplay) {
  const video = dialog.querySelector('video');
  const message = dialog.querySelector('.media-message');
  if (video) bindVideo(record,video,message,autoplay);
}
function bindVideo(record, video, message, autoplay) {
  let externalAttempted = false;
  video.addEventListener('error', () => {
    if (record.origen && !externalAttempted) {
      externalAttempted = true;
      video.removeAttribute('poster');
      video.src = record.origen;
      return;
    }
    video.hidden = true;
    message.hidden = false;
    message.textContent = 'El video no está disponible. Puedes seguir las instrucciones del bloque.';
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
function log(type,title, details = {}) {
  history.unshift({...details,type,title,id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),date:new Date().toISOString()});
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

function navigate(route) {
  if (location.hash === '#' + route) render();
  else location.hash = route;
}
function startActiveTimer() {
  if (!activeTimer) activeTimer = setInterval(updateActiveScreens,250);
}
function stopIdleTimer() {
  if (!classWorkout?.running && !activity?.running) {
    clearInterval(activeTimer);
    activeTimer = 0;
  }
}
function classTiming() {
  if (!classWorkout) return {};
  const w = classWorkout;
  const remaining = w.running ? Math.max(0,w.deadline-Date.now()) : w.remaining;
  return {
    remaining:Math.ceil(remaining/1000),
    elapsed:Math.floor((w.steps[w.index].start+w.steps[w.index].duration-remaining)/1000),
  };
}
function beginClass(key) {
  if (!Object.hasOwn(experience.classData,key)) return;
  if (classWorkout) return navigate(classWorkout.running?'clase-en-vivo':'clase-en-pausa');
  const c = experience.classData[key];
  const exercises = c.exercises.map(entry => {
    if (Array.isArray(entry)) return {title:entry[0],note:entry[1]};
    const record = byKey.get(entry);
    return {title:record.nombre,note:record.indicacion,media:record.media};
  });
  const total = c.minutes*60;
  const count = exercises.length*c.rounds;
  const block = Math.floor((total*1000-(count-1)*12000)/count);
  const steps = [];
  let start = 0;
  for (let i=0; i<count; i++) {
    if (i) {
      steps.push({title:'Descanso',note:'Prepárate para el siguiente movimiento.',duration:12000,start});
      start += 12000;
    }
    const duration = i===count-1 ? total*1000-start : block;
    steps.push({...exercises[i%exercises.length],duration,start});
    start += duration;
  }
  classWorkout = {classId:key,steps,index:0,total,remaining:block,deadline:Date.now()+block,running:true,completed:0,actual:0};
  ui.recentClasses = [key,...ui.recentClasses.filter(id=>id!==key)];
  toDisk('clases-recientes',ui.recentClasses);
  startActiveTimer();
  navigate('clase-en-vivo');
}
function classBlockTime(w) {
  return w.steps[w.index].duration - (w.running ? Math.max(0,w.deadline-Date.now()) : w.remaining);
}
function finishClass() {
  const w = classWorkout;
  if (!w) return;
  ui.summary = {type:'clase',classId:w.classId,title:experience.classData[w.classId].name,
    duration:Math.ceil((w.actual+classBlockTime(w))/1000),completed:w.completed,
    finished:w.completed===w.steps.filter(step=>step.title!=='Descanso').length};
  classWorkout = null;
  stopIdleTimer();
  navigate('resumen');
}
function classStep(timed = false, repeat = false) {
  const w = classWorkout;
  if (!w) return;
  w.actual += classBlockTime(w);
  if (timed && w.steps[w.index].title!=='Descanso') w.completed++;
  if (!repeat && w.index===w.steps.length-1) {
    w.remaining = w.steps[w.index].duration;
    w.running = false;
    finishClass();
    return;
  }
  if (!repeat) w.index++;
  w.remaining = w.steps[w.index].duration;
  w.deadline = Date.now()+w.remaining;
  if (state.tab==='clase-en-vivo') render();
}
function pauseClass() {
  if (!classWorkout?.running) return;
  classWorkout.remaining = Math.max(0,classWorkout.deadline-Date.now());
  classWorkout.running = false;
  stopIdleTimer();
}
function resumeClass() {
  if (!classWorkout || classWorkout.running) return;
  classWorkout.running = true;
  classWorkout.deadline = Date.now()+classWorkout.remaining;
  startActiveTimer();
  navigate('clase-en-vivo');
}
function activitySeconds() {
  if (!activity) return 0;
  return Math.floor((activity.accumulated+(activity.running?Date.now()-activity.since:0))/1000);
}
function geoDistance(from, to) {
  const rad = n => n*Math.PI/180;
  const h = Math.sin(rad(to.latitude-from.latitude)/2)**2 +
    Math.cos(rad(from.latitude))*Math.cos(rad(to.latitude))*Math.sin(rad(to.longitude-from.longitude)/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
}
function startTracking() {
  const a = activity;
  if (!a || !['carrera','caminata'].includes(a.mode)) return;
  if (!navigator.geolocation) {
    a.gpsStatus = 'GPS no disponible. El cronómetro sigue activo.';
    return;
  }
  a.gpsStatus = 'Buscando señal GPS…';
  a.watch = navigator.geolocation.watchPosition(({coords,timestamp}) => {
    if (activity!==a || !a.running || a.watch===null || coords.accuracy>60) return;
    a.gpsStatus = 'GPS activo';
    const old = a.last;
    if (!old) {a.last={coords,timestamp};return;}
    const meters = geoDistance(old.coords,coords);
    if (meters < 4 || timestamp<=old.timestamp || meters/((timestamp-old.timestamp)/1000)>12) return;
    a.distance += meters;
    a.last = {coords,timestamp};
    const second = activitySeconds();
    while (a.splits.length < Math.floor(a.distance/1000)) {
      a.splits.push(Math.max(1,second-a.lastSplit));
      a.lastSplit = second;
    }
  }, error => {
    if (activity!==a || !a.running || a.watch===null) return;
    a.gpsStatus = error.code===1 ? 'GPS sin permiso. El cronómetro sigue activo.' : 'Esperando señal GPS…';
  }, {enableHighAccuracy:true,maximumAge:0,timeout:12000});
}
function stopTracking(a) {
  if (a.watch!==null) navigator.geolocation.clearWatch(a.watch);
  a.watch = null;
  a.last = null;
}
function runStages() {
  const {warmup,work,rest,repeat,cooldown} = ui.intervals;
  return [
    ['Calentamiento',warmup*60],
    ...Array.from({length:repeat},(_,i)=>[[`Trabajo · ${i+1} / ${repeat}`,work*60],['Recuperación',rest*60]]).flat(),
    ['Enfriamiento',cooldown*60],
  ];
}
function beginActivity(mode, goal) {
  if (activity) return navigate('carrera-en-curso');
  const stages = goal==='intervalos' ? runStages() : [];
  activity = {mode,goal,stages,stage:stages[0]?.[0],since:Date.now(),accumulated:0,running:true,
    distance:0,splits:[],lastSplit:0,watch:null,last:null,gpsStatus:'Registro por tiempo'};
  startTracking();
  startActiveTimer();
  navigate('carrera-en-curso');
}
function toggleActivity() {
  const a = activity;
  if (!a) return;
  if (a.running) {
    a.accumulated += Date.now()-a.since;
    a.running = false;
    stopTracking(a);
    stopIdleTimer();
    a.gpsStatus = 'Actividad en pausa';
  } else {
    a.since = Date.now();
    a.running = true;
    a.gpsStatus = 'Registro por tiempo';
    startTracking();
    startActiveTimer();
  }
  render('[data-pausar-actividad]');
}
function closeActivity(save) {
  if (!activity) return;
  const a = activity;
  stopTracking(a);
  if (save) ui.summary = {type:'actividad',mode:a.mode,title:experience.runName(a.mode),
    duration:activitySeconds(),distance:Math.round(a.distance),splits:a.splits};
  activity = null;
  stopIdleTimer();
  navigate(save?'resumen':'actividad');
}
function updateActiveScreens() {
  if (classWorkout?.running) {
    const w = classWorkout;
    const {remaining,elapsed} = classTiming();
    if (!remaining) classStep(true);
    else if (state.tab==='clase-en-vivo') {
      screen.querySelector('.workTop .metric strong').textContent = experience.formatTime(remaining);
      $('marca-clase').textContent = experience.formatTime(elapsed)+' / '+experience.formatTime(w.total);
      $('clase-progreso').style.width = (elapsed/w.total*100)+'%';
    }
  }
  const a = activity;
  if (!a?.running) return;
  const seconds = activitySeconds();
  let stageEnd = 0;
  const current = a.stages.find(([,duration]) => (stageEnd+=duration)>seconds);
  if ((a.goal==='tiempo'&&seconds>=1800) || (a.goal==='distancia'&&a.distance>=5000) || (a.stages.length&&!current)) {
    closeActivity(true);
    return;
  }
  if (current) a.stage = current[0]+' · '+experience.formatTime(stageEnd-seconds);
  if (state.tab==='carrera-en-curso') {
    $('tiempo-activo').textContent = experience.formatTime(seconds);
    const metrics = screen.querySelectorAll('.meters .metric strong');
    metrics[0].textContent = experience.asKm(a.distance);
    metrics[1].textContent = experience.pace(seconds,a.distance);
    $('gps-estado').textContent = a.gpsStatus;
    if ($('intervalo-activo')) $('intervalo-activo').textContent = a.stage;
  }
}
const toggleChoice = (values,value) => values.includes(value) ? values.filter(v=>v!==value) : [...values,value];
const optionKeys = {day:'day',trend:'trend',history:'historyFilter',yoga:'yoga',library:'library'};
function chooseOption(group, index) {
  if (Object.hasOwn(ui.filters,group)) ui.filters[group] = ui.filters[group]===index ? null : index;
  else if (group==='plan-day') ui.planDraft.days = toggleChoice(ui.planDraft.days,index).sort((a,b)=>a-b);
  else if (group==='plan-duration') ui.planDraft.duration = index;
  else if (Object.hasOwn(optionKeys,group)) ui[optionKeys[group]] = index;
  render(`[data-opcion="${group}"][data-index="${index}"]`);
}
function handleScreens(d) {
  if (d.opcion) chooseOption(d.opcion,Number(d.index));
  if ('resetFilters' in d) {ui.filters=emptyFilters();render('[data-reset-filters]');}
  if (d.guardarClase) {
    ui.saved=toggleChoice(ui.saved,d.guardarClase);
    toDisk('clases-guardadas',ui.saved);
    render('[data-guardar-clase]');
  }
  if (d.preferencia) {
    ui.preferences=toggleChoice(ui.preferences,d.preferencia);
    render(`[data-preferencia="${d.preferencia}"]`);
  }
  if ('guardarPreferencias' in d) {
    toDisk('preferencias',ui.preferences);
    toast('Preferencias guardadas');
    navigate('perfil');
  }
  if (d.planTipo) {
    ui.planDraft.types=toggleChoice(ui.planDraft.types,d.planTipo);
    render(`[data-plan-tipo="${d.planTipo}"]`);
  }
  if ('crearPlan' in d) {
    if (!ui.planDraft.days.length || !ui.planDraft.types.length) return toast('Elige días y actividades para tu plan');
    ui.trainingPlan=structuredClone(ui.planDraft);
    toDisk('plan-clases',ui.trainingPlan);
    navigate('plan');
  }
  if (d.empezarClase) beginClass(d.empezarClase);
  if ('repetirClase' in d) classStep(false,true);
  if ('siguienteClase' in d) classStep();
  if ('pausarClase' in d) {pauseClass();navigate('clase-en-pausa');}
  if ('reanudarClase' in d) resumeClass();
  if ('terminarClase' in d) finishClass();
  if (d.iniciarActividad) {
    const form = screen.querySelector('form[data-intervalos]');
    if (form && !persistIntervals(form)) return;
    beginActivity(d.iniciarActividad,d.meta);
  }
  if ('pausarActividad' in d) toggleActivity();
  if ('cancelarActividad' in d) closeActivity(false);
  if ('terminarActividad' in d) closeActivity(true);
  if ('guardarResumen' in d && ui.summary && !ui.summary.saved) {
    const {type,title,...details} = ui.summary;
    log(type,title,details);
    ui.summary.saved=true;
    toast('Guardado en el historial');
    render();
  }
}
function persistIntervals(form) {
  if (!form.reportValidity()) return false;
  ui.intervals = Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,Number(value)]));
  toDisk('intervalos',ui.intervals);
  return true;
}

document.addEventListener('click', event => {
  const el=event.target.closest('button');
  if (!el) return;
  const d=el.dataset;
  handleScreens(d);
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
screen.addEventListener('input',event=>{
  if (event.target.id==='buscar') {state.query=event.target.value;state.offset=24;filter();}
  if (event.target.id==='buscar-clases') {
    ui.classQuery=event.target.value;
    const start=$('explorar-inicio');
    if (start) start.hidden=Boolean(ui.classQuery);
    $('resultados-clases').innerHTML=!start||ui.classQuery ? experience.results(ui) : '';
  }
});
screen.addEventListener('submit',event=>{
  if (!event.target.matches('form[data-intervalos]')) return;
  event.preventDefault();
  if (persistIntervals(event.target)) toast('Intervalos guardados');
});
screen.addEventListener('change',event=>{if(event.target.id==='grupo'){state.group=event.target.value;state.offset=24;filter();}});
dialog.addEventListener('close',()=>{stop();dialog.replaceChildren();if (state.tab==='progreso') render();});
addEventListener('hashchange',()=>{
  if (dialog.open) dialog.close();
  if (state.tab==='clase-en-vivo' && location.hash!=='#clase-en-vivo') pauseClass();
  render();
  screen.classList.add('entrando');
  scrollTo(0,0);
  screen.focus({preventScroll:true});
});
render();
