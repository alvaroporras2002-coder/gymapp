'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
require('../app/productos.js');
const {identify,lookup,valuesFor} = globalThis.IntervaloProductos;

test('valida GTIN y conserva equivalencias con ceros de relleno',()=>{
  assert.equal(identify('3017620422003').key,identify('03017620422003').key);
  assert.equal(identify('036000291452').key,identify('0036000291452').key);
  assert.equal(identify('96385074').key,identify('0000096385074').key);
  assert.equal(identify('04252614','upc_e').code,'042100005264');
  assert.equal(identify('3017620422004'),null);
  assert.equal(identify('0000000000000'),null);
});

test('rechaza otra referencia y conserva los nutrientes que falten',async t=>{
  const barcode = identify('3017620422003');
  const signal = new AbortController().signal;
  const mockProduct = {product_name:'Ejemplo',product_type:'food',nutriments:{
    'energy-kcal_100g':400,carbohydrates_100g:35,fat_100g:'0',
  }};
  const request = t.mock.method(globalThis,'fetch', async()=>new Response(JSON.stringify({
    result:{id:'product_found'},product:{...mockProduct,code:'5449000000996'},
  })));
  assert.deepEqual(await lookup(barcode,signal),{status:'mismatch'});
  request.mock.mockImplementation(async url=>{
    assert.match(url.pathname,/\/api\/v3\/product\/3017620422003$/);
    return new Response(JSON.stringify({result:{id:'product_found'},product:{...mockProduct,code:barcode.code}}));
  });
  const match = await lookup(barcode,signal);
  assert.equal(match.status,'found');
  assert.deepEqual(valuesFor(match.product,50),{kcal:200,protein:null,carbs:17.5,fat:0});
  assert.equal((await lookup(barcode,signal)).status,'found');
  assert.equal(request.mock.callCount(),2);
});

test('distingue un código desconocido de un error de red y de un límite', async t=>{
  const barcode = identify('5449000000996');
  const signal = new AbortController().signal;
  const request = t.mock.method(globalThis,'fetch',async()=>new Response('',{status:429}));
  assert.equal((await lookup(barcode,signal)).status,'limited');
  request.mock.mockImplementation(async()=>{throw new TypeError('Network');});
  assert.equal((await lookup(barcode,signal)).status,'error');
  request.mock.mockImplementation(async()=>new Response('',{status:404}));
  assert.equal((await lookup(barcode,signal)).status,'missing');
});
