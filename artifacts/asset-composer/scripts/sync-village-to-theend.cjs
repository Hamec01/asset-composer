const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const source=path.resolve(__dirname,'../public/asset-packs/fantasy-village-v1');
const target=path.resolve(process.argv[2]||'C:/theend/engine/assets');
const manifest=JSON.parse(fs.readFileSync(path.join(source,'manifest.json'),'utf8'));
if(manifest.schemaVersion!==1||manifest.assets.length!==58)throw new Error('Incomplete fantasy village pack');
const catalogPath=path.join(target,'catalog.json');
const catalog=JSON.parse(fs.readFileSync(catalogPath,'utf8'));
if(catalog.schemaVersion!==1||!Array.isArray(catalog.assets))throw new Error('Unsupported engine catalog');
const records=manifest.assets.map(a=>({id:a.id,name:a.name,role:a.group==='roads'?'surface':'prop',
  file:'fantasy-village-v1/'+(a.catalogFile||a.file),imageWidth:a.catalogWidth||a.imageWidth,
  imageHeight:a.catalogHeight||a.imageHeight,sourceRect:a.catalogRect||a.sourceRect,pivot:a.catalogPivot||a.pivot,
  worldWidth:a.worldWidth,propKind:'rock',collisionRadius:a.collisionRadius,materialTileSpan:1}));
const copies=[...Object.keys(manifest.files),'manifest.json'];
for(const file of copies){
  const input=path.resolve(source,file),destination=path.resolve(target,'fantasy-village-v1',file);
  if(!input.startsWith(source+path.sep)||!destination.startsWith(path.join(target,'fantasy-village-v1')+path.sep))throw new Error('Invalid pack path');
  const bytes=fs.readFileSync(input),hash=manifest.files[file];
  if(hash&&crypto.createHash('sha256').update(bytes).digest('hex')!==hash)throw new Error('Checksum mismatch: '+file);
  if(fs.existsSync(destination)&&!fs.readFileSync(destination).equals(bytes))throw new Error('Existing art differs: '+file);
}
for(const record of records){
  const previous=catalog.assets.find(a=>a.id===record.id);
  if(previous&&JSON.stringify(previous)!==JSON.stringify(record))throw new Error('Existing catalog entry differs: '+record.id);
}
for(const file of copies){
  const destination=path.join(target,'fantasy-village-v1',file);fs.mkdirSync(path.dirname(destination),{recursive:true});
  fs.copyFileSync(path.join(source,file),destination);
}
for(const record of records)if(!catalog.assets.some(a=>a.id===record.id))catalog.assets.push(record);
fs.writeFileSync(catalogPath,JSON.stringify(catalog,null,2)+'\n');
console.log(`THE END: ${records.length} village assets registered; ${catalog.assets.length} total catalog entries.`);
