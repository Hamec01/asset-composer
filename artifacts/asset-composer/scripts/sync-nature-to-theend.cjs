// Add-only transfer of the completed art pack into THE END's existing catalog.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const source = path.resolve(__dirname, '../public/asset-packs/nature-expansion-v1');
const target = path.resolve(process.argv[2] || 'C:/theend/engine/assets');
const manifest = JSON.parse(fs.readFileSync(path.join(source, 'manifest.json'), 'utf8'));
if (manifest.schemaVersion !== 1 || manifest.assets.length !== 60) throw new Error('Expected complete 60-sprite pack');
const catalogPath = path.join(target, 'catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.assets)) throw new Error('Unsupported engine catalog');
const records = manifest.assets.map(a => ({
  id: a.id, name: a.name, role: 'prop', file: 'nature-expansion-v1/' + a.file,
  imageWidth: a.imageWidth, imageHeight: a.imageHeight, sourceRect: a.sourceRect,
  pivot: a.pivot, worldWidth: a.worldWidth, propKind: a.propKind,
  collisionRadius: a.collisionRadius, materialTileSpan: 1,
}));
const copies = [...manifest.assets.map(a => ({ file: a.file, hash: a.sha256 })), { file: 'manifest.json' }];
// Complete validation before writes. Existing asset revisions require a new pack ID.
for (const {file, hash} of copies) {
  if (path.basename(file) !== file) throw new Error('Invalid filename');
  const bytes = fs.readFileSync(path.join(source, file));
  if (hash && crypto.createHash('sha256').update(bytes).digest('hex') !== hash) throw new Error('Source checksum mismatch: ' + file);
  const destination = path.join(target, 'nature-expansion-v1', file);
  if (fs.existsSync(destination) && !bytes.equals(fs.readFileSync(destination))) throw new Error('Existing art differs: ' + file);
}
for (const record of records) {
  const previous = catalog.assets.find(a => a.id === record.id);
  if (previous && JSON.stringify(previous) !== JSON.stringify(record)) throw new Error('Existing catalog entry differs: ' + record.id);
}
fs.mkdirSync(path.join(target, 'nature-expansion-v1'), {recursive:true});
for (const {file} of copies) fs.copyFileSync(path.join(source, file), path.join(target, 'nature-expansion-v1', file));
for (const record of records) if (!catalog.assets.some(a => a.id === record.id)) catalog.assets.push(record);
fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
console.log(`THE END: ${records.length} nature sprites registered; ${catalog.assets.length} total catalog entries.`);
