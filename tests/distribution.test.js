'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('output/CircuitPad.html');

test('offline HTML embeds its scripts and stylesheet, and ships with the full license', () => {
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=|<link\b[^>]*rel="stylesheet"/i);
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), match => match[1]);
  assert.ok(scripts.length > 0);
  new vm.Script(scripts.join('\n'));
  assert.match(html, /<meta name="version" content="\d+\.\d+\.\d+[^"]*">/);
  assert.ok(html.includes(read('LICENSE').trim()));
  assert.equal(read('output/LICENSE'), read('LICENSE'));
});

test('embedded counter matches the downloadable v1 project and migrates to v2', () => {
  const match = html.match(/<script>const counterDemo=(.+?);<\/script>/);
  assert.ok(match, 'Missing embedded example. Run node build.js');
  const sample = JSON.parse(match[1]);
  assert.deepEqual(sample, JSON.parse(read('output/Mod60.json')));
  const project = require('../src/project');
  const parts = require('../src/parts');
  const upgraded = project.validate(parts.upgrade(project.validate(sample)));
  assert.deepEqual(upgraded, JSON.parse(read('output/Mod60-v2.json')));
});
