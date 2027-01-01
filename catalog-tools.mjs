import assert from 'node:assert/strict';

export const siteBase='https://rubocopter.github.io/projects/';
export const issueUrl='https://github.com/rubocopter/translation-releases/issues/new/choose';
const versionPattern=/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:[.-][0-9A-Za-z]+)*)?$/;
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const shaPattern=/^[a-f0-9]{64}$/;
export function isDownloadable(p){return p.source==='central'||p.source==='legacy';}
export function siteUrl(p){return siteBase+p.siteSlug+'/';}
export function changelogPath(p){return 'changelogs/'+p.slug+'.md';}

function validateRelease(p){
  assert.match(p.version,versionPattern,'Versión no válida: '+p.slug);
  assert.match(p.tag,/^[A-Za-z0-9][A-Za-z0-9._-]*$/,'Etiqueta no válida: '+p.slug);
  assert(typeof p.asset==='string' && p.asset.length>0 && !/[/\\\x00-\x1f?#]/.test(p.asset),'Activo no válido: '+p.slug);
  const match=String(p.releaseUrl).match(/^https:\/\/github\.com\/rubocopter\/([A-Za-z0-9._-]+)\/releases\/tag\/([A-Za-z0-9._-]+)$/);
  assert(match && match[2]===p.tag,'URL de publicación no coincide con etiqueta: '+p.slug);
  const expected='https://github.com/rubocopter/'+match[1]+'/releases/download/'+p.tag+'/'+encodeURIComponent(p.asset);
  assert.equal(p.downloadUrl,expected,'URL de descarga no coincide con activo: '+p.slug);
  return match[1];
}

export function validateCatalog(c){
  assert.equal(c.schemaVersion,1,'Schema del catálogo no admitido');
  assert(Array.isArray(c.projects) && c.projects.length>0,'Catálogo vacío');
  const slugs=new Set(), sites=new Set(), downloads=new Set();
  for(const p of c.projects){
    assert.match(p.slug,slugPattern,'Proyecto no válido');
    assert.match(p.siteSlug,slugPattern,'Ficha no válida');
    assert(!slugs.has(p.slug),'Proyecto duplicado: '+p.slug);slugs.add(p.slug);
    assert(!sites.has(p.siteSlug),'Ficha duplicada: '+p.siteSlug);sites.add(p.siteSlug);
    assert(typeof p.title==='string' && p.title.trim()===p.title && p.title.length>0 && !/[\r\n]/.test(p.title),'Título no válido');
    assert.equal(typeof p.beta,'boolean','Estado beta no válido: '+p.slug);
    assert(['review','external','unpublished','legacy','central'].includes(p.source),'Fuente desconocida: '+p.slug);
    if(p.source==='review'){
      for(const field of ['version','tag','releaseUrl','downloadUrl','asset']) assert.equal(p[field],null,'Proyecto en revisión no tiene publicación: '+p.slug+' / '+field);
      assert(p.sha256==null && p.size==null,'Proyecto en revisión no tiene activo verificado');
      assert(!p.beta,'Proyecto en revisión no es una beta descargable');
    }else if(!isDownloadable(p)){
      assert.equal(p.downloadUrl,null,'No hay descarga directa catalogada: '+p.slug);
    }else{
      const repo=validateRelease(p);
      if(p.source==='central'){
        assert.equal(repo,'translation-releases','Repositorio central no válido');
        assert.equal(p.tag,(p.tagPrefix??p.slug)+'-'+p.version,'Etiqueta central no corresponde a la versión');
      }else{
        assert.notEqual(repo,'translation-releases','Una fuente anterior no es central');
      }
      assert.match(p.sha256,shaPattern,'SHA-256 no válido: '+p.slug);
      assert(Number.isSafeInteger(p.size)&&p.size>0,'Tamaño no válido: '+p.slug);
      assert(!downloads.has(p.downloadUrl),'Descarga primaria duplicada'); downloads.add(p.downloadUrl);
    }
    const versions=new Set(p.version?[p.version]:[]);
    if(p.legacy!=null){
      assert(Array.isArray(p.legacy),'Historial anterior no válido');
      for(const old of p.legacy){
        validateRelease({...old,slug:p.slug});
        assert(!versions.has(old.version),'Versión duplicada en historial: '+p.slug);
        versions.add(old.version);
      }
    }
  }
  return c;
}

const groups=[
  {title:'Science Adventure', test:s=>/^(chaos-|robotics-notes-)/.test(s),
   order:['chaos-head-noah','robotics-notes-elite','chaos-child','robotics-notes-dash']},
  {title:'Ace Attorney',test:s=>/^(phoenix-wright-|apollo-justice$|the-great-ace-attorney-)/.test(s),
   order:['phoenix-wright-ace-attorney-trilogy','apollo-justice','the-great-ace-attorney-chronicles']},
  {title:'AI: THE SOMNIUM FILES',test:s=>/^(ai-the-somnium-files-|no-sleep-for-kaname-date$)/.test(s),
   order:['ai-the-somnium-files-nirvana-initiative','no-sleep-for-kaname-date']},
  {title:'Project Zero / Fatal Frame',test:s=>s.startsWith('fatal-frame-'),
   order:['fatal-frame-mol','fatal-frame-mobw']},
  {title:'Like a Dragon / Yakuza',test:s=>s.startsWith('yakuza-'),order:[]},
  {title:'Otros proyectos',test:()=>true,order:[]},
];
export function groupedProjects(projects){
  const result=groups.map(g=>({...g,projects:[]}));
  for(const p of projects)result.find(g=>g.test(p.slug)).projects.push(p);
  for(const g of result){
    const rank=p=>g.order.includes(p.slug)?g.order.indexOf(p.slug):g.order.length;
    g.projects.sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title,'es'));
  }
  return result.filter(g=>g.projects.length);
}
export function projectStatus(p){
  if(p.source==='review')return 'En revisión';
  if(p.source==='unpublished')return 'Pendiente';
  if(p.source==='external')return 'Distribución externa';
  let label='Publicada';
  if(p.beta){
    if(/-rc(?:\.|$)/i.test(p.version))label='Candidata (RC)';
    else if(/-beta(?:\.|$)/i.test(p.version)||p.version.startsWith('v0.'))label='Beta pública';
    else label='Preliminar';
  }
  return p.source==='legacy'?label+' · repositorio anterior':label;
}
function cell(s){return String(s).replace(/\|/g,'\\|');}

export function renderReadme(c){
  validateCatalog(c);
  const total=c.projects.length, active=c.projects.filter(isDownloadable).length;
  const reviewing=c.projects.filter(p=>p.source==='review').length;
  const other=total-active-reviewing;
  const lines=[
    '<!-- Generado desde catalog.json mediante node generate-readme.mjs. No editar las tablas a mano. -->',
    '# Traducciones al castellano · Onitaku',
    '',
    'Repositorio público de distribuciones, historiales e incidencias de las traducciones de Onitaku.',
    '',
    '[Web de proyectos](https://rubocopter.github.io/) · [Informar de un error]('+issueUrl+')',
    '',
    '## Última versión de cada juego',
    '',
    '**'+total+' proyectos · '+active+' con descarga · '+reviewing+' en revisión'+(other?' · '+other+' con otro estado':'')+'.**',
    '',
    'Cada juego tiene su propia versión vigente. La tabla ofrece **una única descarga por proyecto** con publicación disponible; la ficha explica requisitos, instalación y estado, y el historial recoge los cambios y, cuando siguen accesibles, las publicaciones anteriores.',
    '',
    'Las etiquetas beta, preliminar y candidata identifican publicaciones de prueba. Una versión publicada no equivale por sí sola a una revisión completa en partida. Los proyectos en revisión no ofrecen descarga hasta que haya una publicación verificada.',
    '',
  ];
  for(const group of groupedProjects(c.projects)){
    lines.push('### '+group.title,'',
       '| Juego | Versión vigente | Estado | Descargar | Ficha | Cambios |',
       '| --- | --- | --- | --- | --- | --- |');
    for(const p of group.projects){
      const downloadable=isDownloadable(p);
      const version=downloadable?'`'+p.version+'`':'—';
      const download=downloadable?'[Descargar]('+p.downloadUrl+')':'—';
      lines.push('| '+cell(p.title)+' | '+version+' | '+projectStatus(p)+' | '+download+
        ' | [Ficha]('+siteUrl(p)+') | [Historial]('+changelogPath(p)+') |');
    }
    lines.push('');
  }
  lines.push(
    '## Instalación e incidencias',
    '',
    'Se requiere una copia legítima de cada juego. Lee la ficha y las instrucciones de su publicación antes de instalar; comprueba la versión y conserva tu respaldo.',
    '',
    'Para comunicar un fallo utiliza los [formularios de incidencias]('+issueUrl+'). Elige el proyecto en el desplegable, comprueba la versión e indica dónde aparece el problema y cómo reproducirlo. Evita spoilers en el título; una captura es opcional. No adjuntes recursos ni partidas del juego.',
    '',
    '## Mantener el catálogo',
    '',
    'El archivo [catalog.json](catalog.json) es la fuente de las versiones vigentes. No uses la etiqueta «Latest» global del repositorio para identificar la última versión de un juego.',
    '',
    '1. Publica únicamente un paquete verificado y distribuible cuando corresponda. Usa una etiqueta propia del juego, conserva las versiones anteriores y su estado de publicación.',
    "2. Actualiza la entrada de `catalog.json` con la versión, etiqueta, enlaces exactos, activo, SHA-256, tamaño y estado preliminar. Añade los cambios al historial en `changelogs/<slug>.md`.",
    "3. Ejecuta `node generate-readme.mjs`, `node validate.mjs` y `node --test`. Opcionalmente, `node verify-public.mjs --site` comprueba las publicaciones públicas mediante GitHub CLI y las fichas web.",
    '4. Si añades un proyecto, crea su historial, conserva identificadores únicos y actualiza las opciones de los tres formularios y su etiqueta de juego. Después sincroniza la ficha web.',
    '',
    'El README se genera localmente, sin API ni credenciales. Consulta las [notas de mantenimiento](docs/mantenimiento.md) si actualizas el catálogo. Las publicaciones históricas no se convierten en descargas vigentes. Consulta la [lista de todas las publicaciones centrales](https://github.com/rubocopter/translation-releases/releases) para el archivo histórico.',
    ''
  );
  return lines.join('\n');
}

export function validateChangelog(text,p){
  const normalized=text.replace(/\r\n/g,'\n');
  assert(normalized.startsWith('# Historial: '+p.title+'\n'),'Encabezado del historial incorrecto: '+p.slug);
  assert(normalized.includes('../README.md')&&normalized.includes(siteUrl(p)),'Enlaces de ficha o catálogo incorrectos: '+p.slug);
  if(isDownloadable(p)){
    assert(normalized.split('\n').some(x=>x.startsWith('## '+p.version) &&
      (x.length===3+p.version.length||/\s/.test(x[3+p.version.length]))),
      'Falta versión vigente en historial: '+p.slug);
    assert(normalized.includes(p.releaseUrl),'El historial no enlaza la publicación vigente: '+p.slug);
  }else if(p.source==='review'){
    assert.match(normalized,/## En revisión\b/i,'Falta estado de revisión: '+p.slug);
  }
  assert(!/https:\/\/github\.com\/rubocopter\/[^\s)]+\/releases\/download\//.test(normalized),
    'Los historiales enlazan publicaciones, no descargas directas');
  const allowed=new Set([p.releaseUrl,...(p.legacy??[]).map(x=>x.releaseUrl)].filter(Boolean));
  const allowedRepos=new Set(['translation-releases',...[...allowed].map(url=>new URL(url).pathname.split('/')[2])]);
  for(const hit of normalized.matchAll(/https:\/\/github\.com\/rubocopter\/([A-Za-z0-9._-]+)/g)){
    assert(allowedRepos.has(hit[1]),'Repositorio no catalogado en historial: '+hit[1]);
  }
  for(const hit of normalized.matchAll(/https:\/\/github\.com\/rubocopter\/[^\s)]+\/releases\/(?:tag\/[^\s)]+|latest)/g)){
    assert(allowed.has(hit[0]),'Enlace de publicación no catalogado: '+hit[0]);
  }
}
export function validateIssueForm(text,projects){
  const normalized=text.replace(/\r\n/g,'\n');
  for(const id of ['project','version','scene','reproduction','screenshot']){
    assert.equal([...normalized.matchAll(new RegExp('^\\s*id: '+id+'\\s*$','gm'))].length,1,'Campo del formulario incorrecto: '+id);
  }
  const dropdown=normalized.match(/  - type: dropdown\n    id: project\n([\s\S]*?)(?=\n  - type:|$)/);
  assert(dropdown,'No hay desplegable de proyecto');
  const options=dropdown[1].match(/      options:\n((?:        - "[^"\n]+"\n)+)/);
  assert(options,'No hay opciones de proyecto');
  const slugs=[...options[1].matchAll(/^        - ("[^"\n]+")$/gm)].map(x=>JSON.parse(x[1]));
  assert.equal(new Set(slugs).size,slugs.length,'Opciones de proyecto duplicadas');
  assert.deepEqual(slugs.sort(),projects.map(p=>p.slug).sort(),'Las opciones de proyecto no coinciden con el catálogo');
  assert.match(dropdown[1],/    validations:\n      required: true/,'El proyecto debe ser obligatorio');
}
