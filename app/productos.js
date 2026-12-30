'use strict';

globalThis.IntervaloProductos = (() => {
  const fields = [
    'code','product_type','obsolete','product_name','product_name_es','brands','quantity',
    'product_quantity_unit','serving_size','serving_quantity_unit','image_front_small_url',
    'image_front_url','nutriments','nutrition_data_per','no_nutrition_data',
  ];
  const site = 'https://world.openfoodfacts.org';
  const cache = new Map();
  const labels = [
    ['kcal','Energía','kcal'],['protein','Proteína','g'],['carbs','Carbohidratos','g'],['fat','Grasa','g'],
  ];

  function upcEtoA(code) {
    if (!/^[01]\d{7}$/.test(code)) return '';
    const [number,a,b,c,d,e,last,check] = code;
    if ('012'.includes(last)) return number+a+b+last+'0000'+c+d+e+check;
    if (last==='3') return number+a+b+c+'00000'+d+e+check;
    if (last==='4') return number+a+b+c+d+'00000'+e+check;
    return number+a+b+c+d+e+'0000'+last+check;
  }

  function identify(raw, format = 'gtin') {
    const scanned = String(raw).trim().replace(/[ -]/g,'');
    const code = format==='upc_e' ? upcEtoA(scanned) : scanned;
    if (!/^(?:\d{8}|\d{12,14})$/.test(code) || /^0+$/.test(code)) return null;
    const sum = [...code].reverse().slice(1).reduce((n,d,i)=>n+Number(d)*(i%2===0?3:1),0);
    if ((10-sum%10)%10 !== Number(code.at(-1))) return null;

    const key = code.padStart(14,'0');
    const ean = key[0]==='0' ? key.slice(1) : '';
    const restricted = /^(?:02|04|2\d)/.test(ean) || (key.startsWith('000000') && /^2/.test(key.slice(6)));
    return {scanned,code,key,restricted};
  }

  function number(value) {
    if ((typeof value!=='number' && typeof value!=='string') || String(value).trim()==='') return null;
    const n = Number(value);
    return Number.isFinite(n) && n>=0 ? n : null;
  }

  function clean(value, limit = 160) {
    return typeof value==='string' ? value.trim().slice(0,limit) : '';
  }

  function photoURL(raw) {
    try {
      const url = new URL(raw);
      return url.protocol==='https:' && url.hostname==='images.openfoodfacts.org' ? url.href : '';
    } catch { return ''; }
  }

  function nutrition(product) {
    const data = product.nutriments || {};
    const serving = product.nutrition_data_per==='serving' && clean(product.serving_size);
    const volume = product.product_quantity_unit==='ml' || (!product.product_quantity_unit && product.serving_quantity_unit==='ml');
    const suffix = serving ? '_serving' : '_100g';
    const energyKJ = number(data['energy-kj'+suffix]) ?? number(data['energy'+suffix]);
    const nutrients = product.no_nutrition_data==='on' ? {} : {
      kcal:number(data['energy-kcal'+suffix]) ?? (energyKJ===null ? null : energyKJ/4.184),
      protein:number(data['proteins'+suffix]),carbs:number(data['carbohydrates'+suffix]),fat:number(data['fat'+suffix]),
    };
    return {basis:serving?1:100,unit:serving?'porcion':volume?'ml':'g',serving:serving||'',nutrients};
  }

  function productFrom(data, barcode) {
    if (data?.result?.id!=='product_found' || !data.product) return {status:'error'};
    const product = data.product;
    const code = clean(product.code,14);
    const matched = identify(code);
    if (!matched || matched.key!==barcode.key) return {status:'mismatch'};
    if (product.product_type && product.product_type!=='food') return {status:'nonfood'};
    if (product.obsolete==='on' || product.obsolete===true) return {status:'missing'};
    const name = clean(product.product_name_es) || clean(product.product_name);
    if (!name) return {status:'unnamed'};

    return {status:'found',product:{
      ...nutrition(product),key:barcode.key,code:barcode.code,name,source:'off',
      brand:clean(product.brands),quantity:clean(product.quantity,80),
      photo:photoURL(product.image_front_small_url || product.image_front_url),
      url:site+'/product/'+matched.code,
    }};
  }

  async function lookup(barcode, signal) {
    if (barcode.restricted) return {status:'restricted'};
    const saved = cache.get(barcode.key);
    if (saved && saved.expires>Date.now()) return saved.result;
    const url = new URL(site+'/api/v3/product/'+barcode.code);
    url.search = new URLSearchParams({
      fields:fields.join(','), lc:'es', product_type:'food',
      app_name:'Intervalo',app_version:'1.0',app_platform:'Web',
    });
    let result;
    try {
      // Abortado al cambiar de pantalla o al rebasar el tiempo de espera.
      const stop = new AbortController();
      const cancel = () => stop.abort();
      signal.addEventListener('abort',cancel,{once:true});
      const deadline = setTimeout(cancel,12000);
      if (signal.aborted) cancel();
      try {
        const response = await fetch(url,{
          signal:stop.signal, credentials:'omit', redirect:'error',
          headers:{'X-User-Agent':'Intervalo/1.0 (https://github.com/alvaroporras2002-coder/gymapp)'},
        });
        if (response.status===429) return {status:'limited'};
        if (response.status===404) result = {status:'missing'};
        else if (response.ok) result = productFrom(await response.json(),barcode);
        else result = {status:'error'};
      } finally {
        signal.removeEventListener('abort',cancel);
        clearTimeout(deadline);
      }
    } catch {
      return {status:signal.aborted?'aborted':'error'};
    }
    if (result.status==='found' || result.status==='missing') {
      if (cache.size>=60) cache.delete(cache.keys().next().value);
      cache.set(barcode.key,{result,expires:Date.now()+(result.status==='found'?86400000:180000)});
    }
    return result;
  }

  function valuesFor(product, amount) {
    return Object.fromEntries(labels.map(([key])=>{
      const value=number(product.nutrients[key]);
      return [key,value===null?null:value*amount/product.basis];
    }));
  }
  return {identify,lookup,number,valuesFor,labels};
})();
