'use strict';

globalThis.IntervaloNutricion = (() => {
  const {identify,lookup,number,valuesFor,labels} = globalThis.IntervaloProductos;
  const esc = value => String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const $ = id => document.getElementById(id);
  const day = date => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  const meals = {desayuno:'Desayuno',almuerzo:'Almuerzo',cena:'Cena',merienda:'Merienda'};
  const unitLabel = unit => unit==='porcion'?'porciones':unit;
  const printable = value => value.toLocaleString('es',{maximumFractionDigits:1});
  const title = (tag,text) => `<header class="title"><span class="over">${tag}</span><h1>${text}</h1></header>`;
  const action = (label,attr,icon='→') => `<button class="action" ${attr}><span>${label}</span><b aria-hidden="true">${icon}</b></button>`;
  const note = text => `<p class="panel coach">${esc(text)}</p>`;

  let diaryDate = day(new Date());
  let barcode = null;
  let product = null;
  let request = null;
  let currentRoute = '';
  let stream = null;
  let capture = 0;
  let scanTimer = 0;
  let library = null;
  let reader = null;

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem('intervalo.nutricion.'+key)) ?? fallback; }
    catch { return fallback; }
  }

  function write(key, value) {
    try {
      localStorage.setItem('intervalo.nutricion.'+key,JSON.stringify(value));
      return true;
    } catch {return false;}
  }

  function entries() {
    const stored = read('diario',[]);
    return Array.isArray(stored) ? stored : [];
  }

  function privateProducts() {
    const stored = read('productos',{});
    return stored && typeof stored==='object' && !Array.isArray(stored) ? stored : {};
  }

  function metrics(nutrients, partial = {}) {
    return `<div class="meters">${labels.map(([key,name,unit],i)=>{
      const v = number(nutrients[key]);
      return `<div class="metric ${['acid','aqua','lilac','pink'][i]}"><strong>${v===null?'—':printable(v)+(partial[key]?'+':'')+' '+unit}</strong><span>${name}</span></div>`;
    }).join('')}</div>`;
  }

  function diary() {
    const rows = entries().filter(item=>item.date===diaryDate);
    const totals = {}, partial = {};
    labels.forEach(([key])=>{
      const known = rows.map(row=>number(row.nutrients?.[key])).filter(value=>value!==null);
      totals[key] = known.length ? known.reduce((sum,value)=>sum+value,0) : null;
      partial[key] = known.length<rows.length;
    });
    return title('Nutrición','Diario de comidas')+
      '<a class="action" href="#escaner"><span>Escanear producto</span><b aria-hidden="true">▥</b></a>'+
      `<label class="nutri-field nutri-date"><span>Fecha del registro</span><input type="date" id="nutri-fecha" value="${esc(diaryDate)}"></label><div id="diario-contenido">`+
      metrics(totals,partial)+
      (Object.values(partial).some(Boolean)?'<p class="nutri-note">El signo + indica un total parcial. Hay alimentos sin ese dato.</p>':'')+
      (rows.length ? Object.entries(meals).map(([key,name])=>{
        const items = rows.filter(item=>item.meal===key);
        if (!items.length) return '';
        return `<div class="heading"><h2>${name}</h2></div><ul class="nutri-entries">${items.map(item=>
          `<li class="row"><div><b>${esc(item.name)}</b><small>${esc(printable(item.amount))} ${esc(unitLabel(item.unit))} · ${item.nutrients?.kcal==null?'Sin dato de kcal':esc(printable(item.nutrients.kcal))+' kcal'}</small></div><button type="button" data-nutri="quitar" data-entry="${esc(item.id)}" aria-label="Quitar ${esc(item.name)}">×</button></li>`).join('')}</ul>`;
      }).join('') : note('Escanea un envase para añadir tu primera comida de este día.'))+'</div>';
  }

  function scanner() {
    return title('Nutrición','Escanear producto')+
      '<a class="nutri-back" href="#nutricion">‹ Diario de comidas</a>'+
      '<div class="scan-view"><video id="nutri-camara" muted playsinline aria-label="Vista de la cámara trasera" hidden></video><div class="scan-frame" aria-hidden="true"><i></i></div><span class="scan-copy">Alinea el código dentro del marco</span></div>'+
      '<div class="nutri-controls"><button type="button" class="primary" id="nutri-activacion" data-nutri="camara">Abrir cámara</button><label class="nutri-file"><span>Leer una foto</span><input id="nutri-foto" type="file" accept="image/*" aria-label="Leer el código de una foto"></label></div>'+
      '<p id="nutri-estado" class="nutri-note" role="status" aria-live="polite">La cámara y las fotos se procesan en tu dispositivo.</p>'+
      '<form class="nutri-form" data-nutri-form="codigo"><label class="nutri-field"><span>Código de barras</span><input id="nutri-codigo" name="code" type="text" inputmode="numeric" autocomplete="off" placeholder="Escribe los dígitos del envase" maxlength="20" required></label>'+
      '<div class="nutri-controls"><label class="nutri-field"><span>Formato</span><select name="format" aria-label="Formato del código"><option value="gtin">EAN / UPC-A</option><option value="upc_e">UPC-E</option></select></label>'+
      '<button class="secondary" type="submit">Buscar producto</button></div></form><div id="nutri-resultado"></div>';
  }

  function status(text) {
    if ($('nutri-estado')) $('nutri-estado').textContent = text;
  }

  function result(html, focus = false) {
    const area = $('nutri-resultado');
    if (!area || !isScanner()) return;
    area.innerHTML = html;
    if (focus) {
      area.querySelector('h2')?.focus({preventScroll:true});
      area.scrollIntoView({block:'start'});
    }
  }

  function displayedProduct(item) {
    const base = item.unit==='porcion' ? '1 porción'+(item.serving?' · '+item.serving:'') : item.basis+' '+item.unit;
    const source = item.source==='off'
      ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Open Food Facts ↗</a>`
      : '<span>Etiqueta guardada en este dispositivo</span>';
    result(`<section class="nutri-result panel"><span class="over">${item.source==='off'?'Código coincidente':'Tu producto'}</span><div class="product-label">${item.photo?`<img src="${esc(item.photo)}" alt="Envase registrado en Open Food Facts" referrerpolicy="no-referrer" width="72" height="72">`:''}<div><h2 tabindex="-1">${esc(item.name)}</h2><p>${esc([item.brand,item.quantity].filter(Boolean).join(' · '))}</p><code>${esc(item.code)}</code></div></div><div class="product-source">${source}</div></section>`+
      `<div class="heading"><h2>Información de la etiqueta</h2><span>${esc(base)}</span></div>`+metrics(item.nutrients)+
      (item.source==='off'?'<p class="nutri-note">Comprueba el nombre, la presentación y los valores con el envase.</p>':'')+
      (item.nutrients.kcal==null ? '<p class="nutri-note">La ficha no incluye calorías. Puedes añadirlas desde la etiqueta.</p>':'')+
      '<form class="nutri-form" data-nutri-form="diario"><div class="nutri-controls">'+
      `<label class="nutri-field"><span>Cantidad (${esc(unitLabel(item.unit))})</span><input name="amount" type="number" min="0.01" max="10000" step="any" value="${item.basis}" required></label>`+
      `<label class="nutri-field"><span>Comida</span><select name="meal" aria-label="Comida">${Object.entries(meals).map(([key,v])=>`<option value="${key}">${v}</option>`).join('')}</select></label></div><p id="nutri-cantidad" class="nutri-note"></p>`+
      action('Añadir al diario','type="submit"','＋')+
      '<button type="button" class="secondary" data-nutri="etiqueta">Anotar los datos de mi etiqueta</button></form>',true);
    updatePortion();
    const img = $('nutri-resultado').querySelector('img');
    img?.addEventListener('error',()=>img.remove(),{once:true});
  }

  const messages = {
    missing:'El código es válido y todavía no aparece en Open Food Facts.',
    unnamed:'El catálogo tiene el código, pero la ficha todavía no tiene nombre.',
    restricted:'Este código es de circulación interna. Usa la etiqueta de tu envase.',
    nonfood:'El código pertenece a un producto fuera del catálogo de alimentos.',
    mismatch:'El catálogo devolvió un código distinto. Revisa los dígitos del envase.',
    limited:'El catálogo alcanzó su límite temporal. Intenta de nuevo en un minuto.',
    error:'No pudimos conectar con el catálogo. Revisa tu conexión e inténtalo otra vez.',
  };

  function noMatch(kind) {
    const canRetry = kind==='limited'||kind==='error'||kind==='mismatch';
    result(`<section class="panel coach"><h2 tabindex="-1">${canRetry?'Consulta pendiente':'Sin ficha de alimento'}</h2><p>${esc(messages[kind]||messages.error)}</p><code>${esc(barcode.code)}</code></section>`+
      (canRetry?action('Volver a consultar','type="button" data-nutri="reintentar"'):'')+
      (kind!=='nonfood'?'<button type="button" class="secondary" data-nutri="etiqueta">Guardar datos de la etiqueta</button>':''),true);
  }

  function editLabel() {
    if (!barcode) return;
    const item = product;
    const value = k => item?.nutrients[k] ?? '';
    const options = [['g','Por 100 g'],['ml','Por 100 ml'],['porcion','Por una porción']];
    result(`<form class="nutri-form" data-nutri-form="etiqueta"><h2 tabindex="-1">Datos de tu etiqueta</h2><p class="nutri-note">Se guardan en este dispositivo con el código ${esc(barcode.code)}.</p>`+
      `<label class="nutri-field"><span>Nombre del alimento</span><input name="name" value="${esc(item?.name||'')}" maxlength="160" required></label>`+
      `<div class="nutri-controls"><label class="nutri-field"><span>Marca</span><input name="brand" value="${esc(item?.brand||'')}" maxlength="120"></label>`+
      `<label class="nutri-field"><span>Presentación</span><input name="quantity" value="${esc(item?.quantity||'')}" placeholder="Ej. 250 g" maxlength="80"></label></div>`+
      `<label class="nutri-field"><span>Valores de la etiqueta</span><select name="unit" aria-label="Valores de la etiqueta">${options.map(([k,v])=>`<option value="${k}" ${item?.unit===k?'selected':''}>${v}</option>`).join('')}</select></label>`+
      `<label class="nutri-field" id="nutri-porcion" ${item?.unit!=='porcion'?'hidden':''}><span>Tamaño indicado</span><input name="serving" value="${esc(item?.serving||'')}" maxlength="60" placeholder="Ej. 2 cucharadas (30 g)"></label>`+
      `<div class="nutri-controls nutri-grid">${labels.map(([k,l,u])=>`<label class="nutri-field"><span>${l} (${u})</span><input name="${k}" type="number" min="0" max="10000" step="any" value="${esc(value(k))}" placeholder="Sin dato"></label>`).join('')}</div>`+
      '<label class="nutri-check"><input type="checkbox" required> Confirmo que los datos corresponden a este envase.</label>'+
      action('Guardar producto','type="submit"','✓')+
      '<button type="button" class="secondary" data-nutri="cancelar">Cancelar</button></form>',true);
  }

  function saveLabel(form) {
    const data = new FormData(form);
    const name = data.get('name').trim();
    if (!name) {status('Escribe el nombre que aparece en el envase.');return;}
    const unit = data.get('unit');
    const item = {name,unit,source:'personal',key:barcode.key,code:barcode.code,
      basis:unit==='porcion'?1:100,brand:data.get('brand').trim(),quantity:data.get('quantity').trim(),
      serving:unit==='porcion'?data.get('serving').trim():'',
      nutrients:Object.fromEntries(labels.map(([key])=>[key,number(data.get(key))])),
    };
    if (!write('productos',{...privateProducts(),[item.key]:item})) {
      status('No se pudo guardar el producto. Revisa el espacio disponible del navegador.');
      return;
    }
    product = item;
    status('Guardamos la etiqueta para el próximo escaneo.');
    displayedProduct(item);
  }

  function updatePortion() {
    const amount = document.querySelector('[data-nutri-form="diario"] [name=amount]')?.valueAsNumber;
    if (!(amount>0) || !product) {
      if ($('nutri-cantidad')) $('nutri-cantidad').textContent = '';
      return;
    }
    const values = valuesFor(product,amount);
    const known = labels.filter(([key])=>values[key]!==null).map(([key,name,u])=>`${name}: ${printable(values[key])} ${u}`);
    $('nutri-cantidad').textContent = known.length ? known.join(' · ') : 'Esta ficha se añadirá sin valores nutricionales.';
  }

  function saveEntry(form) {
    const data = new FormData(form);
    const amount = number(data.get('amount'));
    const meal = data.get('meal');
    if (!product || !(amount>0) || amount>10000 || !Object.hasOwn(meals,meal)) return;
    const id = globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
    const entry = {id, meal, amount, date:diaryDate, code:product.code, name:product.name, unit:product.unit,
      source:product.source,nutrients:valuesFor(product,amount)};
    if (!write('diario',[entry,...entries()])) {
      status('No se pudo guardar este registro en el navegador.');
      return;
    }
    form.querySelector('[type=submit]').disabled = true;
    location.hash='nutricion';
  }

  function isScanner() { return currentRoute==='escaner' && location.hash==='#escaner'; }

  async function find(raw, format) {
    stopCamera();
    request?.abort();
    request = null;
    product = null;
    barcode = identify(raw,format);
    result('');
    if (!barcode) {
      status('El código no es válido. Revisa todos los dígitos y el formato.');
      return;
    }
    $('nutri-codigo').value = barcode.scanned;
    document.querySelector('[data-nutri-form="codigo"] [name=format]').value = format;
    const stored = privateProducts()[barcode.key];
    if (stored) {
      product = stored;
      status('Código reconocido en tus etiquetas guardadas.');
      displayedProduct(stored);
      return;
    }
    status('Consultando el código '+barcode.scanned+'…');
    const controller = new AbortController();
    request = controller;
    const reply = await lookup(barcode,controller.signal);
    if (request!==controller || !isScanner()) return;
    request = null;
    if (reply.status==='found') {
      product = reply.product;
      status('Producto encontrado por su código de barras.');
      displayedProduct(product);
    } else {
      status(messages[reply.status] || messages.error);
      noMatch(reply.status);
    }
  }

  function loadReader() {
    if (!library) {
      library = new Promise((resolve,reject)=>{
        const script = document.createElement('script');
        script.src = 'app/vendor/zxing-0.21.3.min.js';
        script.onload = () => globalThis.ZXing ? resolve(globalThis.ZXing) : reject(new Error('ZXing'));
        script.onerror = () => {script.remove();reject(new Error('ZXing'));};
        document.head.append(script);
      }).catch(error=>{library=null;throw error;});
    }
    return library;
  }

  function decode(canvas,z) {
    if (!reader) {
      reader = new z.MultiFormatReader();
      const formats = ['EAN_13','UPC_A','UPC_E','EAN_8','ITF'].map(name=>z.BarcodeFormat[name]);
      reader.setHints(new Map([[z.DecodeHintType.POSSIBLE_FORMATS,formats],[z.DecodeHintType.TRY_HARDER,true]]));
    }
    try {
      const {width,height} = canvas;
      const pixels = canvas.getContext('2d').getImageData(0,0,width,height);
      const gray = z.HTMLCanvasElementLuminanceSource.toGrayscaleBuffer(pixels.data,width,height);
      const source = new z.RGBLuminanceSource(gray,width,height);
      const decoded = reader.decodeWithState(new z.BinaryBitmap(new z.HybridBinarizer(source)));
      const raw = decoded.getText();
      const type = decoded.getBarcodeFormat();
      const format = type===z.BarcodeFormat.UPC_E?'upc_e':'gtin';
      if (type===z.BarcodeFormat.ITF && raw.length!==14) return null;
      const matched = identify(raw,format);
      return matched ? {raw,format,key:matched.key} : null;
    } catch (error) {
      if (error instanceof z.NotFoundException || error instanceof z.ChecksumException || error instanceof z.FormatException) return null;
      throw error;
    }
  }

  function decodeEitherOrientation(canvas, rotated, z) {
    const match = decode(canvas,z);
    if (match) return match;
    rotated.width = canvas.height;
    rotated.height = canvas.width;
    const context = rotated.getContext('2d',{willReadFrequently:true});
    context.translate(rotated.width,0);
    context.rotate(Math.PI/2);
    context.drawImage(canvas,0,0);
    return decode(rotated,z);
  }

  function draw(canvas, source, width, height, max) {
    const scale = Math.min(1,max/Math.max(width,height));
    canvas.width = Math.max(1,Math.round(width*scale));
    canvas.height = Math.max(1,Math.round(height*scale));
    canvas.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0,canvas.width,canvas.height);
  }

  function stopCamera() {
    capture++;
    clearTimeout(scanTimer);
    stream?.getTracks().forEach(track=>track.stop());
    stream = null;
    const video = $('nutri-camara');
    if (video) {
      video.srcObject = null;
      video.hidden = true;
      $('nutri-activacion').textContent = 'Abrir cámara';
      delete $('nutri-activacion').dataset.waiting;
    }
  }

  async function openCamera() {
    if (stream) {stopCamera();status('Cámara cerrada.');return;}
    stopCamera();
    const token = capture;
    if (!navigator.mediaDevices?.getUserMedia) {
      status('La cámara en vivo requiere HTTPS. Usa una foto o escribe el código.');
      return;
    }
    $('nutri-activacion').textContent = 'Cancelar cámara';
    $('nutri-activacion').dataset.waiting = 'true';
    status('Esperando permiso para usar la cámara…');
    try {
      const z = await loadReader();
      if (!isScanner() || token!==capture || document.hidden) return;
      const camera = await navigator.mediaDevices.getUserMedia({audio:false,video:{
        facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},
      }});
      if (!isScanner() || token!==capture || document.hidden) {
        camera.getTracks().forEach(track=>track.stop());
        return;
      }
      stream = camera;
      const video = $('nutri-camara');
      video.hidden = false;
      video.srcObject = camera;
      await video.play();
      if (!isScanner() || token!==capture) return;
      $('nutri-activacion').textContent = 'Cerrar cámara';
      status('Acerca el código al marco y mantén el envase quieto.');
      const canvas = document.createElement('canvas');
      const rotated = document.createElement('canvas');
      let previous = '';
      const frame = () => {
        if (!isScanner() || token!==capture || document.hidden) return;
        try {
          if (video.readyState>=2 && video.videoWidth) {
            draw(canvas,video,video.videoWidth,video.videoHeight,960);
            const match = decodeEitherOrientation(canvas,rotated,z);
            if (match && previous===match.key) {find(match.raw,match.format);return;}
            previous = match?.key || '';
          }
          scanTimer = setTimeout(frame,220);
        } catch {
          stopCamera();
          status('No se pudo leer la cámara. Prueba con una foto del código.');
        }
      };
      frame();
    } catch (error) {
      if (!isScanner() || token!==capture) return;
      stopCamera();
      status(error.name==='NotAllowedError'?'Activa el permiso de cámara o usa una foto del código.':'No se pudo abrir la cámara. Usa una foto o el código escrito.');
    } finally {
      if (isScanner() && token===capture) delete $('nutri-activacion').dataset.waiting;
    }
  }

  async function readPhoto(file) {
    if (!file) return;
    stopCamera();
    const token = capture;
    const photoURL = URL.createObjectURL(file);
    status('Leyendo el código en la foto…');
    try {
      const z = await loadReader();
      if (!isScanner() || token!==capture) return;
      const img = new Image();
      img.src = photoURL;
      await img.decode();
      if (!isScanner() || token!==capture) return;
      const canvas = document.createElement('canvas');
      draw(canvas,img,img.naturalWidth,img.naturalHeight,1800);
      const match = decodeEitherOrientation(canvas,document.createElement('canvas'),z);
      if (match) await find(match.raw,match.format);
      else status('No se distinguió el código. Prueba con una foto de cerca, sin reflejos.');
    } catch {
      if (isScanner() && token===capture) status('No se pudo leer esta foto. Prueba otra imagen o escribe el código.');
    } finally { URL.revokeObjectURL(photoURL); }
  }

  function beforeRender(route) {
    if (route!==currentRoute || route==='escaner') {
      stopCamera();
      request?.abort();
      request = null;
      barcode = null;
      product = null;
    }
    currentRoute = route;
  }

  const main = $('vista');
  main.addEventListener('click',event=>{
    const button = event.target.closest('button[data-nutri]');
    if (!button) return;
    switch (button.dataset.nutri) {
      case 'camara':
        if (button.dataset.waiting==='true') {stopCamera();status('Cámara cerrada.');}
        else openCamera();
        break;
      case 'etiqueta': editLabel(); break;
      case 'cancelar':
        if (product) displayedProduct(product);
        else find($('nutri-codigo').value,document.querySelector('[data-nutri-form="codigo"] [name=format]').value);
        break;
      case 'reintentar':
        find($('nutri-codigo').value,document.querySelector('[data-nutri-form="codigo"] [name=format]').value);
        break;
      case 'quitar':
        if (confirm('¿Quitar este alimento del diario?') && write('diario',entries().filter(item=>item.id!==button.dataset.entry))) main.innerHTML = diary();
        break;
    }
  });
  main.addEventListener('submit',event=>{
    const form = event.target;
    if (!form.dataset.nutriForm) return;
    event.preventDefault();
    if (form.dataset.nutriForm==='codigo') {
      const data = new FormData(form);
      find(data.get('code'),data.get('format'));
    }
    if (form.dataset.nutriForm==='etiqueta' && barcode) saveLabel(form);
    if (form.dataset.nutriForm==='diario') saveEntry(form);
  });
  main.addEventListener('change',event=>{
    const el = event.target;
    if (el.id==='nutri-fecha' && /^\d{4}-\d{2}-\d{2}$/.test(el.value)) {
      diaryDate = el.value;
      const updated = document.createElement('template');
      updated.innerHTML = diary();
      $('diario-contenido').replaceWith(updated.content.querySelector('#diario-contenido'));
    }
    if (el.id==='nutri-foto') {readPhoto(el.files[0]);el.value='';}
    if (el.name==='unit' && $('nutri-porcion')) $('nutri-porcion').hidden = el.value!=='porcion';
  });
  main.addEventListener('input',event=>{
    if (event.target.name==='amount' && $('nutri-cantidad')) updatePortion();
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && isScanner()) {stopCamera();status('Cámara cerrada.');}
  });
  addEventListener('pagehide',stopCamera);
  return {screens:{nutricion:['Hoy',diary],escaner:['Hoy',scanner]},beforeRender};
})();
