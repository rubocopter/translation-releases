import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {validateCatalog,renderReadme,validateChangelog,validateIssueForm,changelogPath} from './catalog-tools.mjs';
const c=validateCatalog(JSON.parse(await readFile(new URL('./catalog.json',import.meta.url),'utf8')));
const readme=await readFile(new URL('./README.md',import.meta.url),'utf8');
assert.equal(readme.replace(/\r\n/g,'\n'),renderReadme(c),'README desactualizado. Ejecuta node generate-readme.mjs.');
const files=await readdir(new URL('./changelogs/',import.meta.url),{withFileTypes:true});
assert(files.every(f=>f.isFile()),'Solo se admiten archivos de historial');
assert.deepEqual(files.map(f=>f.name).sort(),c.projects.map(p=>p.slug+'.md').sort(),'Debe existir exactamente un historial por proyecto');
for(const p of c.projects){
  const text=await readFile(new URL('./'+changelogPath(p),import.meta.url),'utf8');
  validateChangelog(text,p);
}
for(const kind of ['translation','interface','installation']){
  const y=await readFile(new URL('./.github/ISSUE_TEMPLATE/'+kind+'.yml',import.meta.url),'utf8');
  validateIssueForm(y,c.projects);
}
await readFile(new URL('./docs/mantenimiento.md',import.meta.url),'utf8');
console.log('Catálogo, README, '+c.projects.length+' historiales y formularios válidos.');
