// Inline all assets so the exported HTML works offline under file://.
const fs = require('node:fs');
const path = require('node:path');
const license = fs.readFileSync(path.join(__dirname, 'LICENSE'), 'utf8');
const sample = require('./mod60/layout').doc;
const upgraded = require('./src/project').validate(require('./src/parts').upgrade(sample));
const source = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');
const html = source('index.html')
  .replace('<!doctype html>', () => '<!doctype html>\n<!--\n' + license.trim() + '\n-->')
  .replace('const counterDemo=null;', () => 'const counterDemo=' + JSON.stringify(sample).replaceAll('<','\\u003c') + ';')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, name) => '<style>\n' + source(name) + '\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, name) => '<script>\n' + source(name) + '\n</script>');
fs.mkdirSync(path.join(__dirname, 'output'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'output/LICENSE'), license);
fs.writeFileSync(path.join(__dirname, 'output/CircuitPad.html'), html);
fs.writeFileSync(path.join(__dirname, 'output/Mod60-v2.json'), JSON.stringify(upgraded, null, 2)+'\n');
