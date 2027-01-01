import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {validateCatalog,isDownloadable,siteUrl} from './catalog-tools.mjs';

export async function verifyPublicCatalog(catalog,api){
  validateCatalog(catalog);
  const repos=new Map();
  let current=0,historical=0;
  async function check(row,expectedStatus){
    const repo=new URL(row.releaseUrl).pathname.split('/').slice(1,3).join('/');
    if(!repos.has(repo)){
      const metadata=await api('repos/'+repo);
      assert(metadata.full_name===repo && metadata.private===false && metadata.visibility==='public',
        'El repositorio debe ser público: '+repo);
      repos.set(repo,metadata);
    }
    const release=await api('repos/'+repo+'/releases/tags/'+encodeURIComponent(row.tag));
    assert.equal(release.tag_name,row.tag,'Etiqueta remota no coincide');
    assert.equal(release.html_url,row.releaseUrl,'URL remota no coincide');
    assert.equal(release.draft,false,'La publicación es un borrador: '+row.tag);
    if(expectedStatus!=null)assert.equal(release.prerelease,expectedStatus,'Estado preliminar no coincide: '+row.tag);
    const assets=release.assets.filter(a=>a.name===row.asset);
    assert.equal(assets.length,1,'Debe existir un activo exacto: '+row.asset);
    assert.equal(assets[0].browser_download_url,row.downloadUrl,'URL de activo no coincide');
    if(row.sha256!=null)assert.equal(assets[0].digest,'sha256:'+row.sha256,'SHA-256 remoto no coincide');
    if(row.size!=null)assert.equal(assets[0].size,row.size,'Tamaño remoto no coincide');
  }
  for(const p of catalog.projects){
    if(isDownloadable(p)){await check(p,p.beta);current++;}
    for(const old of p.legacy??[]){await check(old,null);historical++;}
  }
  return {current,historical,repositories:repos.size};
}

async function ghApi(route){
  // Read only. The caller first checks the repository's public visibility.
  const {stdout}=await promisify(execFile)('gh',['api',route],{maxBuffer:10*1024*1024,encoding:'utf8'});
  return JSON.parse(stdout);
}

async function main(){
  const args=process.argv.slice(2);
  assert(args.every(a=>a==='--site')&&args.length<=1,'Uso: node verify-public.mjs [--site]');
  const catalog=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url),'utf8'));
  const verified=await verifyPublicCatalog(catalog,ghApi);
  console.log('Releases públicas: '+verified.current+' vigentes, '+verified.historical+' históricas, '+verified.repositories+' repositorios públicos (metadatos y huellas).');
  if(args.includes('--site')){
    let pages=0;
    for(const p of catalog.projects){
      const url=siteUrl(p);
      const response=await fetch(url,{method:'HEAD',redirect:'follow',signal:AbortSignal.timeout(20000)});
      assert(response.ok,'Ficha no accesible: '+url+' ('+response.status+')');
      pages++;
    }
    console.log('Fichas web accesibles: '+pages+'.');
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main();
