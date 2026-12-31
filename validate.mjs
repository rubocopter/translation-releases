import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const c=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url),'utf8'));
assert.equal(c.schemaVersion,1);
const seen=new Set(), sites=new Set();
for(const p of c.projects){
  assert.match(p.slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert(!seen.has(p.slug)); seen.add(p.slug);
  assert(!sites.has(p.siteSlug)); sites.add(p.siteSlug);
  if(p.source==='review'){for(const k of ['version','tag','releaseUrl','downloadUrl','asset']) assert.equal(p[k],null);continue;}
  if(p.source==='unpublished'||p.source==='external'){assert.equal(p.downloadUrl,null);continue;}
  assert.match(p.version,/^v\d[\w.-]*$/);
  assert(p.releaseUrl?.startsWith('https://github.com/rubocopter/'));
  assert(p.releaseUrl.endsWith('/releases/tag/'+p.tag));
  assert(p.downloadUrl?.startsWith(p.releaseUrl.replace('/tag/','/download/')+'/'));
  if(p.source==='central') {
    assert(p.tag.startsWith((p.tagPrefix ?? p.slug)+'-v'));
    assert.match(p.sha256,/^[a-f0-9]{64}$/);
    assert(p.size>0);
  }
}
for(const kind of ['translation','interface','installation']){
  const y=await readFile(new URL('./.github/ISSUE_TEMPLATE/'+kind+'.yml',import.meta.url),'utf8');
  for(const p of c.projects) assert(y.includes(JSON.stringify(p.slug)));
  for(const id of ['project','version','scene','reproduction','screenshot']) assert(y.includes('id: '+id));
}
console.log('Catálogo y formularios válidos:',c.projects.length);
