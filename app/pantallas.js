'use strict';

// El HTML de estas vistas conserva la composición del PDF de Intervalo.
globalThis.IntervaloPantallas = (() => {
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const route = (page, id) => '#' + page + (id ? '/' + encodeURIComponent(id) : '');
  const link = (page, name, id, cl = '') => `<a href="${route(page,id)}" class="${cl}">${esc(name)}</a>`;
  const btn = (name, attrs, cl = '') => `<button type="button" class="${cl}" ${attrs}>${esc(name)}</button>`;
  const title = (label, over) => `<header class="title"><span class="over">${esc(over)}</span><h1>${esc(label)}</h1></header>`;
  const label = (s, more = '') => `<div class="heading"><h2>${esc(s)}</h2>${more}</div>`;
  const action = (name, page, id, glyph = '→') => `<a class="action" href="${route(page,id)}"><span>${esc(name)}</span><b aria-hidden="true">${glyph}</b></a>`;
  const command = (name, attrs, glyph = '→') => `<button type="button" class="action" ${attrs}><span>${esc(name)}</span><b aria-hidden="true">${glyph}</b></button>`;
  const numeric = (value, name, color = 'acid') => `<div class="metric ${color}"><strong>${esc(value)}</strong><span>${esc(name)}</span></div>`;
  const meters = (...items) => `<div class="meters">${items.join('')}</div>`;
  const mark = s => `<span class="meta">${esc(s)}</span>`;
  const section = name => `<span class="over">${esc(name)}</span>`;
  const photo = c => `<img class="photo" src="assets/fotos/editorial/${c.asset}.jpg" alt="">`;
  const list = items => `<div class="rows">${items.map(item => {
    const [icon, name, note, value, color = 'acid', page, id] = item;
    const tag = page ? 'a' : 'div';
    const href = page ? ` href="${route(page,id)}"` : '';
    return `<${tag} class="row"${href}><span class="glyph ${color}" aria-hidden="true">${esc(icon)}</span><div><b>${esc(name)}</b>${note ? `<small>${esc(note)}</small>` : ''}</div>${value ? `<strong>${esc(value)}</strong>` : ''}</${tag}>`;
  }).join('')}</div>`;
  const chips = (names, chosen, group) => `<div class="chips">${names.map((name,i) => btn(name,`data-opcion="${group}" data-index="${i}" aria-pressed="${chosen===i}"`,chosen===i?'active':'')).join('')}</div>`;
  const classTabs = active => `<div class="chips">${[['Para ti','clases'],['Tipos','explorar'],['Colecciones','coleccion']].map(([name,page],i)=>link(page,name,'',i===active?'active':'')).join('')}</div>`;
  const activities = [
    ['↗','Carrera exterior','GPS · Distancia y ritmo','▷','aqua','preparar-carrera','carrera'],
    ['≈','Caminata','Exterior · Ritmo libre','▷','acid','preparar-carrera','caminata'],
    ['◌','Ciclismo interior','Bicicleta fija','▷','pink','preparar-carrera','ciclismo'],
    ['◇','Fuerza funcional','Gimnasio o casa','▷','lilac','sesion'],
    ['~','Movilidad','Sin equipo','▷','aqua','previa','stretch'],
    ['＋','Otra actividad','Registro libre','›','acid','preparar-carrera','otra'],
  ];
  const classData = {
    strength: {label:'Fuerza', name:'Piernas con Mara', minutes:24, gear:'Mancuernas', level:'Nivel medio', asset:0, coach:'Mara', zone:'Piernas', exercises:['p-012','p-022','p-001','p-002','p-018','p-030','p-101'], rounds:3},
    boxing: {label:'Boxeo', name:'Cardio de boxeo', minutes:18, gear:'Sin equipo', level:'Nivel medio', asset:1, coach:'Leo', zone:'Todo el cuerpo', exercises:[['Guardia y desplazamiento','Da pasos cortos y mantén la guardia alta.'],['Golpes al aire','Alterna la mano adelantada y la atrasada con control.'],'p-099',['Boxeo de sombra','Combina golpes al aire a un ritmo que puedas sostener.']], rounds:3},
    yoga: {label:'Yoga', name:'Respira y fluye', minutes:20, gear:'Tapete', level:'Todos los niveles', asset:2, coach:'Iris', zone:'Todo el cuerpo', exercises:[['Respiración sentada','Respira con calma y relaja los hombros.'],'p-111','p-119','p-085'], rounds:2},
    stretch: {label:'Movilidad', name:'Movilidad de cuerpo completo', minutes:14, gear:'Tapete', level:'Todos los niveles', asset:3, coach:'Mara', zone:'Todo el cuerpo', exercises:['p-111','p-115','b-rocking-frog-stretch','p-119'], rounds:2},
    cycle: {label:'Ciclismo', name:'Subida progresiva', minutes:30, gear:'Bicicleta fija', level:'Nivel medio', asset:4, coach:'Leo', zone:'Piernas', exercises:[['Pedaleo suave','Empieza con una cadencia cómoda.'],['Aumenta la resistencia','Sube un nivel de resistencia y mantén el control.'],['Vuelve al ritmo base','Reduce la resistencia y conserva una cadencia estable.']], rounds:3},
    gym: {label:'Fuerza', name:'Fuerza desde la base', minutes:31, gear:'Mancuernas', level:'Nivel medio', asset:5, coach:'Mara', zone:'Todo el cuerpo', exercises:['p-002','p-041','p-051','p-022','p-032'], rounds:3},
    run: {label:'Carrera', name:'Distancia suave', minutes:35, gear:'Sin equipo', level:'Todos los niveles', asset:6, coach:'Leo', zone:'Piernas', exercises:[['Caminata de calentamiento','Camina a un ritmo cómodo.'],['Trote suave','Corre a un ritmo que te permita conversar.'],['Vuelta a la calma','Camina y baja el ritmo de forma gradual.']], rounds:1},
    pilates: {label:'Pilates', name:'Centro y control', minutes:22, gear:'Tapete', level:'Todos los niveles', asset:7, coach:'Iris', zone:'Todo el cuerpo', exercises:['p-075','p-030','p-085','p-080'], rounds:2},
  };
  const classDuration = c => `${c.minutes} min`;
  const classDetails = c => `${c.gear} · ${c.level}`;
  const hero = (key, name, target) => {
    const c = classData[key];
    const tag = target ? 'a' : 'div';
    return `<${tag} class="hero"${target ? ` href="${route(target,key)}"` : ''}>${photo(c)}<div class="heroCopy">${section(`${c.label} / ${classDuration(c)}`)}<h2>${esc(name || c.name)}</h2><p>${esc(classDetails(c))}</p></div></${tag}>`;
  };
  const tile = (key, options = {}) => {
    const c = classData[key];
    const copy = `${photo(c)}<div class="tileCopy"><span>${esc(c.label)} · ${classDuration(c)}</span><b>${esc(options.short ? c.label : c.name)}</b></div>`;
    return options.select
      ? `<button class="tile ${options.active?'selected':''}" type="button" data-${options.select}="${key}" aria-pressed="${options.active}">${copy}</button>`
      : `<a class="tile" href="${route(options.page || (options.short && key==='yoga' ? 'yoga' : 'previa'),key)}">${copy}</a>`;
  };
  const tiles = (keys, options) => `<div class="tiles">${keys.map(key=>tile(key,options)).join('')}</div>`;
  const thumbRows = keys => `<div class="rows thumbs">${keys.map(key=>{
    const c=classData[key];
    return `<a class="row" href="${route('previa',key)}">${photo(c)}<div><b>${esc(c.name)}</b><small>${classDuration(c)} · ${esc(classDetails(c))}</small></div><strong>›</strong></a>`;
  }).join('')}</div>`;
  const graph = (values, color = 'acid', captions = ['06:00','12:00','18:00']) => `<div class="graph ${color}"><div>${values.map(v=>`<i style="--v:${Math.min(100,Math.max(0,v))}%"></i>`).join('')}</div><footer>${captions.map(x=>`<span>${esc(x)}</span>`).join('')}</footer></div>`;
  const spark = (values,color) => `<div class="spark ${color}" aria-hidden="true">${values.map(v=>`<i style="--v:${v}%"></i>`).join('')}</div>`;
  const track = (name, value, percent,color='acid') => `<div class="track ${color}"><div><span>${esc(name)}</span><strong>${esc(value)}</strong></div><i><b style="width:${Math.min(100,Math.max(0,percent))}%"></b></i></div>`;
  const lanes = (metrics) => `<div class="panel tracks">${track('Energía',metrics.energy,metrics.energyRatio,'pink')}${track('Actividad',metrics.minutes,metrics.minutesRatio)}${track('De pie',metrics.stand,metrics.standRatio,'aqua')}</div>`;
  const week = (dates, group, picked) => `<div class="seven">${dates.map((date,i)=>{
    const active=picked.includes(i), name=['L','M','X','J','V','S','D'][i];
    return `<button type="button" class="${active?'active':''}" data-opcion="${group}" data-index="${i}" aria-label="${name} ${date}" aria-pressed="${active}"><span>${name}</span><b>${date}</b></button>`;
  }).join('')}</div>`;
  const demoBars = [10,17,13,21,37,52,39,65,22,6,18,25,26,43,62,58,78,65,55,64,83,71,58,45,36,48,35,30];
  const example = {energy:'426 / 580 kcal',energyRatio:73,minutes:'36 / 45 min',minutesRatio:80,stand:'8 / 10 h',standRatio:80,steps:'6.240',distance:'4,8 km'};
  const days = ['L','M','X','J','V','S','D'];
  const asKm = n => n > 0 ? (n/1000).toLocaleString('es',{minimumFractionDigits:1,maximumFractionDigits:2})+' km' : '—';
  const dayKey = date => date.toLocaleDateString('es-CA');
  const dateLabel = date => date.toLocaleDateString('es',{weekday:'long',day:'numeric',month:'long'});
  const weekDates = () => {
    const start=new Date();
    start.setDate(start.getDate()-((start.getDay()+6)%7));
    return days.map((_,i)=>{const date=new Date(start);date.setDate(start.getDate()+i);return date;});
  };
  const sums = items => ({
    min:Math.floor(items.reduce((n,r)=>n+(r.duration||0),0)/60),
    distance:items.reduce((n,r)=>n+(r.distance||0),0),
  });
  function stats(history,date) {
    if (!history.length) return example;
    const summary = sums(history.filter(item=>dayKey(new Date(item.date))===dayKey(date)));
    return {energy:'—',energyRatio:0,minutes:`${summary.min} / 45 min`,minutesRatio:summary.min/45*100,stand:'—',standRatio:0,steps:'—',distance:asKm(summary.distance)};
  }
  function searchBox(ctx) {
    return `<label class="search"><span aria-hidden="true">⌕</span><input id="buscar-clases" aria-label="Busca una clase o actividad" placeholder="Busca una clase o actividad" type="search" value="${esc(ctx.classQuery)}"></label>`;
  }
  function classMatches(ctx) {
    const clean = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const {duration, gear, intensity, zone, coach} = ctx.filters;
    return Object.keys(classData).filter(key=>{
      const c=classData[key], query=clean(ctx.classQuery).trim();
      return (!query || clean(c.name+' '+c.label+' '+c.gear).includes(query))
        && (duration===null || c.minutes <= [10,15,20,30,45][duration])
        && (gear===null || c.gear===[ 'Sin equipo','Mancuernas','Tapete','Bicicleta fija'][gear])
        && (intensity===null || c.level===['Todos los niveles','Nivel medio'][intensity])
        && (zone===null || c.zone===['Piernas','Todo el cuerpo'][zone])
        && (coach===null || c.coach===['Mara','Leo','Iris'][coach]);
    });
  }
  const emptyGraph = s => `<div class="graph empty-graph"><div>${esc(s)}</div></div>`;
  const noItems = s => `<p class="panel coach">${esc(s)}</p>`;
  function results(ctx) {
    const matches=classMatches(ctx);
    return label(ctx.classQuery?`Clases · ${ctx.classQuery}`:'Clases',mark(matches.length+' resultados'))+(matches.length ? thumbRows(matches) : noItems('Ajusta la búsqueda o los filtros.'));
  }
  const dateTime = d => new Date(d).toLocaleTimeString('es',{hour:'numeric',minute:'2-digit'});
  const clock = (s,msec) => `<div class="clock"><small>${esc(s)}</small><strong id="tiempo-activo">${msec}</strong></div>`;
  const demoHistory = [
    {type:'actividad',mode:'carrera',title:'Carrera al aire libre',date:'2026-10-14T06:42:00',duration:1686,distance:4800,sample:true},
    {type:'sesion',title:'Fuerza de piernas',date:'2026-10-14T12:10:00',duration:1452,sample:true},
    {type:'sesion',title:'Movilidad',date:'2026-10-13T17:40:00',duration:845,sample:true},
    {type:'actividad',mode:'ciclismo',title:'Ciclismo interior',date:'2026-10-13T18:05:00',duration:1802,sample:true},
    {type:'actividad',mode:'caminata',title:'Caminata exterior',date:'2026-10-12T07:00:00',duration:1944,distance:2900,sample:true},
  ];
  const activityTabs = () => `<div class="chips">${link('historial','Historial')}${link('tendencias','Tendencias')}${link('semanal','Semana')}${link('progreso','Registro')}</div>`;
  function runName(mode) {return ({carrera:'Carrera exterior',caminata:'Caminata',ciclismo:'Ciclismo interior',otra:'Otra actividad'})[mode] || 'Actividad';}
  function formatTime(seconds=0) {return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
  function pace(seconds, meters) {return meters>0 ? formatTime(Math.round(seconds*1000/meters)) : '—';}
  const planTypes = ['strength','stretch','boxing','yoga'];
  const optionDuration = [15,25,40];
  const weekChoice = (picked,group) => week(weekDates().map(x=>x.getDate()),group,picked);
  const collection = [
    ['01','Fuerza de tren inferior','24 min · Mancuernas','›','acid','previa','strength'],
    ['02','Movilidad de cadera','14 min · Tapete','›','aqua','previa','stretch'],
    ['03','Cardio de boxeo','18 min · Sin equipo','›','pink','previa','boxing'],
    ['04','Respira y fluye','20 min · Tapete','›','lilac','previa','yoga'],
  ];
  function transport(commands) {
    return `<div class="transport">${commands.map(([icon,name,doIt],i)=>btn(icon,`aria-label="${esc(name)}" ${doIt}`,i===1?'main-control':'')).join('')}</div>`;
  }
  const screens = {
    hoy: ['Hoy', ctx=>{
      const metrics=stats(ctx.history,new Date()), sample=!ctx.history.length;
      return title('Hoy',dateLabel(new Date()))+
        lanes(metrics)+`<div class="double"><div class="panel">${numeric(metrics.steps,'Pasos','lilac')}${spark(sample?[20,30,60,40,90,27,45]:[0,0,0,0,0,0,0],'lilac')}</div><div class="panel">${numeric(metrics.distance,'Distancia','aqua')}${spark(sample?[18,22,40,68,43,75,81]:[0,0,0,0,0,0,metrics.distance==='—'?0:70],'aqua')}</div></div>`+
        label('Tu clase de hoy',link('clases','Ver clases'))+hero(ctx.preferences[0]||'strength','','previa')+
        `<div class="subnav">${link('semanal','Actividad semanal')}${link('historial','Historial')}${sample?mark('Datos de ejemplo'):''}</div>`+
        list([['▥','Nutrición','Diario de comidas y escáner','›','acid','nutricion']]);
    }],
    semanal: ['Hoy', ctx=>{
      const dates=weekDates(), date=dates[ctx.day];
      const totals=dates.map(d=>sums(ctx.history.filter(item=>dayKey(new Date(item.date))===dayKey(d))).min);
      const max=Math.max(45,...totals);
      const sample=!ctx.history.length;
      return title('Actividad semanal',`${dates[0].getDate()}–${dates[6].getDate()} de ${dates[6].toLocaleDateString('es',{month:'long'})}`)+week(dates.map(x=>x.getDate()),'day',[ctx.day])+lanes(stats(ctx.history,date))+
        label('Minutos por día',mark(sample?'Datos de ejemplo':'Esta semana'))+graph(sample?[55,73,80,18,36,28,10]:totals.map(x=>x/max*100),'acid',days)+
        meters(numeric(sample?'138 min':totals.reduce((a,b)=>a+b,0)+' min','En movimiento'),numeric(sample?'4':totals.filter(x=>x>0).length,'Días activos','aqua'))+activityTabs();
    }],
    tendencias: ['Actividad',ctx=>{
      const range=[28,90,365][ctx.trend];
      const interval=Math.ceil(range/12), counts=Array(12).fill(0), now=Date.now();
      ctx.history.forEach(r=>{const age=Math.floor((now-new Date(r.date).getTime())/86400000);if(age>=0&&age<range) counts[11-Math.floor(age/interval)]+=(r.duration||0)/60;});
      const sample=!ctx.history.length;
      const normalize=Math.max(45,...counts);
      const period=ctx.history.filter(r=>now-new Date(r.date).getTime()<range*86400000);
      return title('Tendencias','Actividad')+chips(['4 semanas','3 meses','1 año'],ctx.trend,'trend')+
        label('Minutos activos',mark(sample?'Ejemplo · ↑ 12 %':sums(period).min+' min'))+
        graph(sample?[16,35,45,33,54,63,47,78,68,89,84,91]:counts.map(n=>n/normalize*100),'acid',['Inicio','Hoy'])+
        `<div class="double"><div class="panel">${numeric(sample?'7.412':'—','Pasos diarios','lilac')}${spark(sample?[33,55,47,65,55,76]:[0,0,0,0,0,0],'lilac')}</div><div class="panel">${numeric(sample?'4,9 km':asKm(sums(period).distance),'Distancia registrada','aqua')}${spark(sample?[27,28,46,41,62,72]:counts.map(n=>n/normalize*100),'aqua')}</div></div>`+
        label('Comparación')+list([['↗','Actividad',sample?'Promedio de ejemplo':'Periodo seleccionado',sample?'↑ 12 %':sums(period).min+' min'],['↗','Distancia',sample?'Promedio de ejemplo':'Periodo seleccionado',sample?'↑ 9 %':asKm(sums(period).distance),'aqua']])+activityTabs();
    }],
    historial: ['Actividad',ctx=>{
      const sample=!ctx.history.length, items=sample?demoHistory:ctx.history;
      const visible=items.filter(item=>ctx.historyFilter===0||(ctx.historyFilter===1?item.mode==='carrera':ctx.historyFilter===2?item.type==='sesion'||item.type==='serie'||['strength','gym'].includes(item.classId):item.mode==='movilidad'||item.classId==='stretch'));
      const byDay=Map.groupBy ? Map.groupBy(visible,item=>dateLabel(new Date(item.date))) : visible.reduce((map,item)=>{const day=dateLabel(new Date(item.date));if(!map.has(day))map.set(day,[]);map.get(day).push(item);return map;},new Map());
      return title('Historial','Actividad')+chips(['Todos','Carrera','Fuerza','Movilidad'],ctx.historyFilter,'history')+
        (sample?mark('Datos de ejemplo'):'')+([...byDay].map(([date,records])=>label(date)+list(records.map(item=>[item.mode==='carrera'?'↗':'◇',item.title,dateTime(item.date)+(item.distance?' · '+asKm(item.distance):''),item.duration?formatTime(item.duration):'✓',item.mode==='carrera'?'aqua':'acid',item.type==='actividad'?'detalle-carrera':'progreso',item.sample?'ejemplo-'+demoHistory.indexOf(item):item.id||String(ctx.history.indexOf(item))]))).join('')||noItems('Las actividades de esta categoría aparecerán aquí.'))+activityTabs();
    }],
    'detalle-carrera': ['Actividad', (ctx,id)=>{
      const sample = /^ejemplo-(\d+)$/.exec(id);
      const data = sample ? demoHistory[Number(sample[1])] : ctx.history.find((x,i)=>(x.id||String(i))===id&&x.type==='actividad');
      if (!data) return title('Detalle de actividad','Actividad')+noItems('Abre una actividad desde el historial.')+activityTabs();
      return title(data.title,`${dateLabel(new Date(data.date))} · ${dateTime(data.date)}`)+meters(numeric(formatTime(data.duration),'Duración'),numeric(asKm(data.distance),'Distancia','aqua'),numeric(pace(data.duration,data.distance),'Ritmo / km','lilac'),numeric(data.sample?'148':'—','Frecuencia · ppm','pink'))+
        label('Parciales')+(data.sample?list([['01','Km 1','146 ppm','6:04','aqua'],['02','Km 2','150 ppm','5:52','aqua'],['03','Km 3','151 ppm','5:48','aqua']]):(data.splits?.length?list(data.splits.map((v,i)=>[String(i+1).padStart(2,'0'),`Km ${i+1}`,'Ritmo del parcial',formatTime(v),'aqua'])):noItems('Los parciales se registran al completar un kilómetro con GPS.')))+
        label('Frecuencia cardíaca',data.sample?mark('Ejemplo'):'')+(data.sample?graph(demoBars,'pink',['0 min','14 min','28 min']):noItems('Sin lecturas de frecuencia cardíaca.'))+activityTabs();
    }],
    clases: ['Clases',ctx=>title('Clases','Tu próximo entrenamiento')+classTabs(0)+hero('strength','Activa tus piernas','previa')+
      action('Ver entrenamiento','previa','strength','▷')+label('También te puede gustar',link('explorar','Todas'))+tiles(['stretch','boxing'])+
      `<div class="subnav">${link('ejercicios','Biblioteca de ejercicios')}${link('sesion','Tu sesión')}${ctx.workout?link(ctx.workout.running?'clase-en-vivo':'clase-en-pausa','Volver a tu clase'):''}</div>`],
    explorar: ['Clases',ctx=>title('Explorar','Clases')+searchBox(ctx)+
      `<div id="explorar-inicio" ${ctx.classQuery?'hidden':''}>${label('Tipos de actividad',link('buscar','Buscar'))}${tiles(['strength','yoga','boxing','cycle','pilates','stretch'],{short:true})}</div><div id="resultados-clases">${ctx.classQuery?results(ctx):''}</div>`+
      `<div class="subnav">${link('filtros','Filtrar clases')}${link('coleccion','Colecciones')}${link('ejercicios','120 ejercicios')}</div>`],
    coleccion: ['Clases',()=>title('Semana de fuerza','Colección · 4 sesiones')+hero('gym','Empieza con una base fuerte','previa')+label('Sesiones de la colección',mark('76 min'))+list(collection)+action('Abrir primera sesión','previa','strength','▷')],
    buscar: ['Clases',ctx=>title('Resultados','Clases')+searchBox(ctx)+`<div class="chips">${link('buscar','Relevancia','','active')}${link('filtros','Duración')}${link('filtros','Equipo')}</div><div id="resultados-clases">${results(ctx)}</div>`],
    filtros: ['Clases',ctx=>title('Filtrar clases',`Búsqueda · ${classMatches(ctx).length} resultados`)+label('Duración')+
      `<div class="pucks">${[10,15,20,30,45].map((n,i)=>`<button type="button" data-opcion="duration" data-index="${i}" class="${ctx.filters.duration===i?'active':''}" aria-pressed="${ctx.filters.duration===i}"><b>${n}</b><small>MIN</small></button>`).join('')}</div>`+
      label('Equipo')+chips(['Sin equipo','Mancuernas','Tapete','Bicicleta fija'],ctx.filters.gear,'gear')+
      label('Intensidad')+chips(['Suave','Media'],ctx.filters.intensity,'intensity')+
      label('Zona del cuerpo')+chips(['Piernas','Todo el cuerpo'],ctx.filters.zone,'zone')+
      label('Entrenador')+chips(['Mara','Leo','Iris'],ctx.filters.coach,'coach')+
      action('Mostrar clases','buscar')+btn('Limpiar filtros','data-reset-filters','secondary')],
    yoga: ['Clases',ctx=>title('Yoga','Explorar clases')+hero('yoga','','previa')+chips(['Todas','Suave','Fluida'],ctx.yoga,'yoga')+
      label('Para empezar')+thumbRows([['yoga','stretch','pilates'],['yoga','stretch'],['yoga','pilates']][ctx.yoga])],
    entrenadora: ['Clases',()=>title('Mara Solís','Entrenadora')+hero('strength','Entrena con Mara','previa')+
      '<div class="panel coach"><b>Fuerza y movilidad</b><span>Clases con instrucciones de técnica y opciones según tu nivel.</span></div>'+label('Clases de Mara')+thumbRows(['strength','stretch'])],
    previa: ['Clases',(ctx,id)=>{
      const key=Object.hasOwn(classData,id)?id:'strength', c=classData[key], saved=ctx.saved.includes(key);
      return title(c.name,`${c.label} · ${c.level}`)+hero(key)+meters(numeric(classDuration(c),'Duración'),numeric(c.exercises.length,'Ejercicios','aqua'))+
        label('Lo que necesitas',c.coach==='Mara'?link('entrenadora','Mara Solís'):'')+
        list(c.gear==='Mancuernas'?[['◇','Mancuernas','Peso ligero y moderado'],['▱','Tapete','Para los ejercicios en el suelo']]:[['◇',c.gear,c.gear==='Sin equipo'?'Reserva un espacio para moverte':'Prepara el material antes de empezar']])+
        command('Empezar clase',`data-empezar-clase="${key}"`,'▷')+btn(saved?'✓ Guardada':'Guardar clase',`data-guardar-clase="${key}" aria-pressed="${saved}"`,'secondary');
    }],
    'clase-en-vivo': ['Clases',ctx=>{
      const w=ctx.workout, step=ctx.step;
      if(!w||!step) return title('Tu clase','Clases')+noItems('Elige una clase y toca Empezar clase.')+action('Ver clases','clases');
      const next=w.steps[w.index+1], elapsed=ctx.elapsed;
      return `<div class="workTop">${title(step.title,`Clase en curso · ${String(w.index+1).padStart(2,'0')} / ${String(w.steps.length).padStart(2,'0')}`)}${meters(numeric(formatTime(ctx.remaining),'Restante','aqua'))}</div>`+
        player(w,step,elapsed)+`<div class="lineProgress"><i id="clase-progreso" style="width:${elapsed/w.total*100}%"></i></div>`+
        label('Siguiente',mark(next?formatTime(Math.floor(next.duration/1000)):'Final'))+(next?list([[String(w.index+2).padStart(2,'0'),next.title,next.note||'', '›']]):noItems('Último bloque de la clase.'))+(step.note?noItems(step.note):'')+
        transport([['↶','Repetir bloque','data-repetir-clase'],['Ⅱ','Pausar clase','data-pausar-clase'],['→','Siguiente bloque','data-siguiente-clase']])+
        btn('Terminar clase','data-terminar-clase','secondary');
    }],
    'clase-en-pausa': ['Clases',ctx=>{
      if(!ctx.workout) return title('Clase en pausa','Clases')+action('Ver clases','clases');
      const c=classData[ctx.workout.classId];
      return title('Clase en pausa',c.name)+player(ctx.workout,ctx.step,ctx.elapsed,true)+label('Ajustes de reproducción')+
        list([['CC',ctx.step.title,ctx.step.note||'Demostración del movimiento',''],['⌁','Tiempo de clase','Cronómetro en pantalla','✓','aqua']])+
        command('Continuar clase','data-reanudar-clase','▷')+btn('Terminar clase','data-terminar-clase','secondary');
    }],
    perfil: ['Perfil',ctx=>title('Tu perfil','Intervalo')+list([
      ['≋','Tu plan',ctx.trainingPlan?'Ver esta semana':'Crear un plan de clases','›','acid',ctx.trainingPlan?'plan':'crear-plan'],
      ['◇','Tu biblioteca','Clases guardadas e historial','›','aqua','guardados'],
      ['◎','Preferencias','Actividades que quieres ver','›','lilac','preferencias'],
      ['▷','Tu sesión','Ejercicios que añadiste','›','pink','sesion'],
      ['◇','Ejercicios','Catálogo de lanzamiento y original','›','aqua','ejercicios'],
      ['▥','Nutrición','Diario de comidas y escáner','›','acid','nutricion'],
    ])],
    'crear-plan': ['Perfil',ctx=>title('Tu plan de clases','Preferencias de entrenamiento')+
      label('Días disponibles')+weekChoice(ctx.planDraft.days,'plan-day')+label('Duración por sesión')+chips(optionDuration.map(n=>n+' min'),ctx.planDraft.duration,'plan-duration')+
      label('Actividades preferidas')+`<div class="tiles">${planTypes.map(key=>tile(key,{short:true,select:'plan-tipo',active:ctx.planDraft.types.includes(key)})).join('')}</div>`+
      command('Crear mi plan','data-crear-plan')],
    plan: ['Perfil',ctx=>{
      const p=ctx.trainingPlan;
      if(!p) return title('Tu plan semanal','Semana actual')+noItems('Elige los días y actividades que prefieres.')+action('Crear mi plan','crear-plan');
      const classes=p.days.map((_,i)=>p.types[i%p.types.length]);
      const current=new Set(weekDates().map(dayKey));
      const finished=ctx.history.filter(x=>x.classId&&x.finished&&p.types.includes(x.classId)&&current.has(dayKey(new Date(x.date))));
      const done=Math.min(classes.length,finished.length);
      return title('Tu plan semanal','Semana actual')+`<div class="panel">${track('Sesiones completas',`${done} / ${classes.length}`,done/classes.length*100)}${meters(numeric(sums(finished).min+' min','Completados','aqua'),numeric(p.days.length*optionDuration[p.duration]+' min','Objetivo semanal','lilac'))}</div>`+
        label('Esta semana')+list(classes.map((key,i)=>[String(i+1).padStart(2,'0'),classData[key].name,`${days[p.days[i]]} · ${classDuration(classData[key])}`,'›','acid','previa',key]))+
        label('Próxima clase')+tiles([classes[done%classes.length]])+action('Editar plan','crear-plan');
    }],
    guardados: ['Perfil',ctx=>{
      const records=ctx.history.filter(item=>item.classId&&item.finished);
      const views=[ctx.saved,ctx.recentClasses,[...new Set(records.map(x=>x.classId))]];
      const keys=views[ctx.library].filter(key=>classData[key]);
      return title('Tu biblioteca','Perfil')+chips(['Guardadas','Recientes','Completadas'],ctx.library,'library')+
        label(['Guardadas','Recientes','Completadas'][ctx.library],mark(`${keys.length} clases`))+
        (keys.length?tiles(keys):noItems('Aquí aparecerán las clases de esta categoría.'))+link('clases','Explorar clases','','secondary');
    }],
    actividad: ['Actividad',()=>title('Registrar actividad','Elige una modalidad')+list(activities)+activityTabs()],
    'preparar-carrera': ['Actividad',(ctx,id)=>{
      const mode=['carrera','caminata','ciclismo','otra'].includes(id)?id:'carrera';
      const gps=mode==='carrera'||mode==='caminata';
      const start=(icon,text,note,key,color)=>`<button class="row active-row" type="button" data-iniciar-actividad="${mode}" data-meta="${key}"><span class="glyph ${color}">${icon}</span><div><b>${text}</b><small>${note}</small></div><strong>→</strong></button>`;
      return title(runName(mode),'Preparación')+hero(mode==='ciclismo'?'cycle':'run','Elige tu objetivo')+
        '<div class="rows">'+start('▷','Inicio libre','Sin objetivo de distancia','libre','acid')+
        start('◷','Tiempo','30 minutos','tiempo','pink')+(gps?start('↗','Distancia','5 kilómetros','distancia','aqua'):'')+
        `<a class="row" href="${route('intervalos',mode)}"><span class="glyph lilac">≋</span><div><b>Intervalos</b><small>Calentamiento, trabajo y recuperación</small></div><strong>→</strong></a></div>`;
    }],
    intervalos: ['Actividad',(ctx,id)=>{
      const mode=['carrera','caminata','ciclismo','otra'].includes(id)?id:'carrera';
      const i=ctx.intervals;
      const field=(key,name,value,unit,max)=>`<label class="row"><span class="glyph aqua">${key==='repeat'?'↻':'•'}</span><div><b>${name}</b><small>${unit}</small></div><input class="count-input" type="number" min="1" max="${max}" name="${key}" value="${value}" required></label>`;
      return title('Intervalos de carrera','Entrenamiento personalizado')+'<div class="intervalGraph" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'+
        `<form data-intervalos="${mode}"><div class="rows">${field('warmup','Calentamiento',i.warmup,'Minutos',60)}${field('work','Trabajo',i.work,'Minutos',60)}${field('rest','Recuperación',i.rest,'Minutos',60)}${field('repeat','Repetir bloque',i.repeat,'Veces',20)}${field('cooldown','Enfriamiento',i.cooldown,'Minutos',60)}</div><button class="action" type="submit"><span>Guardar intervalos</span><b>✓</b></button></form>`+
        command('Iniciar intervalos',`data-iniciar-actividad="${mode}" data-meta="intervalos"`,'▷');
    }],
    'carrera-en-curso': ['Actividad',ctx=>{
      const t=ctx.activity;
      if(!t) return title('Carrera exterior','Entrenamiento')+action('Preparar carrera','preparar-carrera','carrera');
      return title(runName(t.mode),'Entrenamiento activo')+clock('TIEMPO TRANSCURRIDO',formatTime(ctx.runningSeconds))+
        meters(numeric(asKm(t.distance),'Distancia','aqua'),numeric(pace(ctx.runningSeconds,t.distance),'Ritmo / km','lilac'),numeric('—','Frecuencia · ppm','pink'),numeric('—','Energía · kcal'))+
        label('Últimos 10 minutos')+emptyGraph('Sin lecturas de frecuencia cardíaca.')+
        (t.stage?`<p class="panel coach" id="intervalo-activo">${esc(t.stage)}</p>`:'')+
        `<p class="panel coach" id="gps-estado">${esc(t.gpsStatus)}</p>`+
        transport([['×','Cancelar actividad','data-cancelar-actividad'],[t.running?'Ⅱ':'▷',t.running?'Pausar actividad':'Reanudar actividad','data-pausar-actividad'],['✓','Terminar actividad','data-terminar-actividad']]);
    }],
    resumen: ['Actividad',ctx=>{
      const r=ctx.summary;
      if(!r) return title('Resumen','Actividad')+noItems('Completa una sesión para ver el resumen.')+action('Ver historial','historial');
      return title(r.type==='actividad'?'Actividad terminada':'Clase terminada','Resumen de sesión')+
        (r.classId?hero(r.classId):'')+
        meters(numeric(formatTime(r.duration),'Duración'),r.type==='actividad'?numeric(asKm(r.distance),'Distancia','aqua'):numeric(String(r.completed||0),'Bloques completados','aqua'),numeric('—','Frecuencia media · ppm','pink'),numeric('—','Energía · kcal','lilac'))+
        label('Frecuencia cardíaca')+emptyGraph('Sin lecturas de frecuencia cardíaca.')+
        (r.saved?action('Ver historial','historial'):command('Guardar en historial','data-guardar-resumen','✓'));
    }],
    preferencias: ['Perfil',ctx=>title('Elige cómo moverte','Configura tus clases')+
      `<div class="tiles">${['strength','yoga','boxing','cycle','pilates','stretch'].map(key=>tile(key,{short:true,select:'preferencia',active:ctx.preferences.includes(key)})).join('')}</div>`+
      `<div class="panel coach"><b>${ctx.preferences.length} actividades seleccionadas</b><span>Cambia tus preferencias cuando quieras.</span></div>`+
      command('Confirmar preferencias','data-guardar-preferencias','✓')],
  };
  function player(w,step,elapsed,paused=false) {
    const c=classData[w.classId];
    return `<div class="player ${paused?'paused':''}">${step.media?`${photo(c)}<video id="video-clase" playsinline muted loop preload="metadata" poster="assets/fotos/editorial/${c.asset}.jpg" aria-label="${esc(step.title)}"></video><p id="media-clase-error" class="media-message" hidden></p>`:photo(c)}${paused?btn('▷','data-reanudar-clase aria-label="Continuar clase"','playcenter'):''}<span class="playtime" id="marca-clase">${formatTime(elapsed)} / ${formatTime(w.total)}</span></div>`;
  }
  return {screens,classData,results,classMatches,runName,formatTime,asKm,pace};
})();
