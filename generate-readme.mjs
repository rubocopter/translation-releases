import {readFile,writeFile} from 'node:fs/promises';
import {renderReadme} from './catalog-tools.mjs';
const catalog=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url),'utf8'));
const path=new URL('./README.md',import.meta.url);
const expected=renderReadme(catalog);
if(process.argv.length===3&&process.argv[2]==='--check'){
  const actual=await readFile(path,'utf8');
  if(actual.replace(/\r\n/g,'\n')!==expected)throw new Error('README desactualizado. Ejecuta node generate-readme.mjs.');
  console.log('README vigente.');
}else if(process.argv.length===2){
  await writeFile(path,expected,'utf8');
  console.log('README generado desde el catálogo.');
}else throw new Error('Uso: node generate-readme.mjs [--check]');
