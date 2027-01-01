import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
const catalog = JSON.parse(await readFile(new URL('../catalog.json',import.meta.url),'utf8'));
// Imports are dynamic so the red phase reports the missing behaviour, not a loader error.
let tools;
try { tools=await import('../catalog-tools.mjs'); } catch { tools={}; }
function api(name){assert.equal(typeof tools[name],'function','Falta '+name);return tools[name];}
const clone=()=>structuredClone(catalog);
test('catálogo actual incluye exactamente una entrada por juego',()=>{
  const validate=api('validateCatalog');
  assert.equal(new Set(validate(clone()).projects.map(p=>p.siteSlug)).size,catalog.projects.length);
});
test('el README agrupa todos los proyectos y solo ofrece descargas vigentes',()=>{
  const text=api('renderReadme')(clone());
  for(const p of catalog.projects){
    assert.equal(text.split('changelogs/'+p.slug+'.md').length-1,1);
    if(p.downloadUrl) assert.equal(text.split(p.downloadUrl).length-1,1);
    else assert.match(text,new RegExp(p.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
    for(const old of p.legacy??[])assert(!text.includes(old.downloadUrl));
  }
  assert(!text.includes('apollo-justice-v0.1.0-beta.1'));
  assert(text.includes(catalog.projects.length+' proyectos'));
  assert(text.includes(catalog.projects.filter(p=>p.downloadUrl).length+' con descarga'));
  assert(text.includes(catalog.projects.filter(p=>p.source==='review').length+' en revisión'));
});
test('rechaza una ficha duplicada, aunque tenga otro título',()=>{
  const c=clone();c.projects.push({...c.projects[0],slug:'otro'});
  assert.throws(()=>api('validateCatalog')(c),/ficha|duplic/i);
});
test('rechaza una revisión con una descarga oculta',()=>{
  const c=clone();const p=c.projects[0];Object.assign(p,{source:'review',beta:false,version:null,tag:null,releaseUrl:null,asset:null,sha256:null,size:null,downloadUrl:'https://example.com/hidden.zip'});
  assert.throws(()=>api('validateCatalog')(c),/revisión|review/i);
});
test('rechaza nombre de activo, etiqueta o huella incorrectos',()=>{
  const validate=api('validateCatalog');
  for(const mutation of [
    p=>p.downloadUrl=p.downloadUrl.replace(p.asset,'otro.zip'),
    p=>p.tag='v1.0.0',
    p=>p.sha256='bad',
    p=>p.size=0,
  ]){const c=clone();mutation(c.projects.find(p=>p.source==='central'));assert.throws(()=>validate(c));}
});
test('no convierte las preliminares con versión v1.x en finales',()=>{
  const status=api('projectStatus');
  assert.match(status({source:'central',beta:true,version:'v1.0.1'}),/preliminar/i);
  assert.match(status({source:'central',beta:true,version:'v0.1.0-rc.4'}),/candidata/i);
  assert.match(status({source:'central',beta:true,version:'v0.1.0-beta.1'}),/beta/i);
});
test('detecta el proyecto repetido o ausente en las opciones del formulario',async()=>{
  const text=await readFile(new URL('../.github/ISSUE_TEMPLATE/translation.yml',import.meta.url),'utf8');
  const validate=api('validateIssueForm');validate(text,catalog.projects);
  const replaced=text.replace(JSON.stringify(catalog.projects[0].slug),JSON.stringify(catalog.projects[1].slug));
  assert.throws(()=>validate(replaced,catalog.projects),/opciones|proyecto|duplic/i);
});
test('rechaza un historial que enlaza una descarga antigua o un repositorio no presente',()=>{
  const p=catalog.projects.find(p=>p.slug==='i-am-your-beast-vr');
  const validate=api('validateChangelog');
  const text='# Historial: '+p.title+'\n\n[Catálogo](../README.md) [Ficha]('+tools.siteUrl(p)+')\n\n## '+p.version+'\n[Publicación]('+p.releaseUrl+')\n';
  validate(text,p);
  assert.throws(()=>validate(text+'\n[Antigua]('+p.legacy[0].downloadUrl+')\n',p));
  assert.throws(()=>validate(text+'\n[Privada](https://github.com/rubocopter/privado/releases/tag/v0.1.0)\n',p));
  assert.throws(()=>validate(text+'\n[Privada](https://github.com/rubocopter/privado)\n',p));
});
