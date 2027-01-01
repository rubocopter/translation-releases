import assert from 'node:assert/strict';
import test from 'node:test';
let fn;
try { fn=(await import('../verify-public.mjs')).verifyPublicCatalog; } catch {}
const repo='rubocopter/translation-releases';
const tag='example-v1.2.0';
const url='https://github.com/'+repo+'/releases/tag/'+tag;
const download='https://github.com/'+repo+'/releases/download/'+tag+'/example.zip';
const digest='a'.repeat(64);
function fixture(){
 const catalog={schemaVersion:1,projects:[{
  slug:'example',siteSlug:'example-es',title:'Ejemplo',source:'central',beta:true,
  version:'v1.2.0',tag,releaseUrl:url,downloadUrl:download,asset:'example.zip',sha256:digest,size:123,nexusUrl:null
 },{
  slug:'under-review',siteSlug:'under-review-es',title:'En revisión',source:'review',beta:false,
  version:null,tag:null,releaseUrl:null,downloadUrl:null,asset:null,nexusUrl:null
 }]};
 const remote={
   ['repos/'+repo]:{full_name:repo,private:false,visibility:'public'},
   ['repos/'+repo+'/releases/tags/'+tag]:{tag_name:tag,html_url:url,draft:false,prerelease:true,
     assets:[{name:'example.zip',browser_download_url:download,digest:'sha256:'+digest,size:123}]},
 };
 return {catalog,remote,api:async route=>{assert(remote[route],'Ruta inesperada '+route);return remote[route];}};
}
function verifier(){assert.equal(typeof fn,'function','Falta verificación pública');return fn;}
test('valida la release y el activo sin consultar proyectos en revisión',async()=>{
 const x=fixture();assert.deepEqual(await verifier()(x.catalog,x.api),{current:1,historical:0,repositories:1});
});
test('rechaza repositorio privado antes de leer la release',async()=>{
 const x=fixture();x.remote['repos/'+repo].private=true;
 await assert.rejects(()=>verifier()(x.catalog,x.api),/público|privado/i);
});
test('rechaza si el estado preliminar no coincide',async()=>{
 const x=fixture();x.remote['repos/'+repo+'/releases/tags/'+tag].prerelease=false;
 await assert.rejects(()=>verifier()(x.catalog,x.api),/preliminar|prerelease/i);
});
test('rechaza activo o digest incorrectos',async()=>{
 for(const patch of [{digest:'sha256:'+'b'.repeat(64)},{size:124},{browser_download_url:download+'x'}]){
  const x=fixture();Object.assign(x.remote['repos/'+repo+'/releases/tags/'+tag].assets[0],patch);
  await assert.rejects(()=>verifier()(x.catalog,x.api));
 }
});
test('rechaza una publicación borrador',async()=>{
 const x=fixture();x.remote['repos/'+repo+'/releases/tags/'+tag].draft=true;
 await assert.rejects(()=>verifier()(x.catalog,x.api),/borrador|draft/i);
});
