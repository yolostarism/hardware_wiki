import test from 'node:test';
import assert from 'node:assert/strict';
import {knowledgeIndex} from './knowledge.mjs';
import {formatMarkdownSpacing} from './spacing.mjs';

const file=(id,name,body='',wiki_tags=null)=>({id,name,body,wiki_tags,type:'file'});
test('explicit references, code exclusions, reverse edges and suggestions',()=>{
  const [a,b,c]=knowledgeIndex([
    file('a','STM32选型','[[电源]] 《电源》 `[[滤波]]`\n\n~~~\n[[滤波]]\n~~~'),
    file('b','电源'),file('c','滤波','',['STM32'])
  ]);
  assert.deepEqual(a.outgoing,['b']);
  assert.deepEqual(b.incoming,['a']);
  assert.deepEqual(c.incoming,[]);
  assert.equal(a.related[0].id,'c');
  assert.ok(!('body' in a));
});
test('duplicates are ambiguous, ID links survive renaming and never link to self',()=>{
  const [a]=knowledgeIndex([file('a','A','[[重复]] [旧名](#wiki-b) [[A]]'),file('b','新名'),file('c','重复'),file('d','重复')]);
  assert.deepEqual(a.outgoing,['b']);
});
test('spacing preserves exact article titles',()=>{
  assert.equal(formatMarkdownSpacing('用MCU [[学STM32]] 《学STM32》'),'用 MCU [[学STM32]] 《学STM32》');
});
