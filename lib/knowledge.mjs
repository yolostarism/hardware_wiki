import { unified } from 'unified';
import parse from 'remark-parse';
import gfm from 'remark-gfm';
import math from 'remark-math';

const parser = unified().use(parse).use(gfm).use(math);
const topics = {
  STM32: /STM32|Cortex-M/i, MCU: /\bMCU\b|微控制器/i, 选型: /选型|替代料/,
  存储器: /EEPROM|Flash|SRAM|存储器/i, 电源: /电源|LDO|DC.?DC|稳压|降压|整流/i,
  信号采集: /ADC|采集|采样|CS1237/i, 传感器: /传感器|BMP280|XGZP|热电偶/i,
  温控: /温控|PID|热电偶|测温/i, 烤瓷炉: /烤瓷炉/, 电机: /电机|步进|风扇|BLDC/i,
  模拟电路: /运放|放大器|放大电路|比较器/, 滤波: /滤波/, EMC: /EMC|共模|差模|干扰|抗扰/i,
  保护电路: /TVS|压敏|浪涌|过流|过压|保护电路/i, 功率器件: /MOS管|MOSFET|可控硅|IGBT|三极管/i,
  串口: /UART|RS.?485|串口|485通信/i, 通信: /SPI|I²?C总线|I2C|CAN通信|通信|通讯|USB|Wi.?Fi/i,
  PCB: /PCB|Layout|布线|铺铜/i, 隔离: /隔离|光耦/, 开关控制: /继电器|电磁阀|开关驱动/,
  时钟: /晶振|时钟/, 视觉传感: /DVS|类脑视觉/i, 复位: /复位|看门狗/, 封装: /封装|LQFP/i,
};
const key = s => s.trim().toLowerCase();
function infer(name, text) {
  return Object.entries(topics).map(([label, re]) => {
    const count = text.match(new RegExp(re.source, re.flags + 'g'))?.length || 0;
    return [label, (re.test(name) ? 20 : 0) + Math.min(count, 12)];
  }).filter(([,score]) => score >= 3).sort((a,b) => b[1]-a[1]).slice(0,4).map(([label]) => label);
}

// Only explicit references create edges. Existing Markdown links and code stay intact.
export function wikiLinks(files, self) {
  const ids = new Map(files.map(f => [f.id, f]));
  const titles = new Map();
  for (const f of files) {
    const k = key(f.name);
    titles.set(k, titles.has(k) ? null : f);
  }
  return tree => {
    const targets = new Set();
    function visit(node) {
      if (node.type === 'link') {
        const id = node.url?.match(/^#wiki-([\w-]+)$/)?.[1];
        if (id && ids.has(id) && id !== self) targets.add(id);
        return;
      }
      if (!node.children || ['linkReference','image','imageReference','definition'].includes(node.type)) return;
      node.children = node.children.flatMap(child => {
        if (child.type !== 'text') { visit(child); return [child]; }
        const text = child.value, parts = [];
        let start = 0;
        for (const match of text.matchAll(/\[\[([^\]\n]+)\]\]|《([^《》\n]+)》/gu)) {
          const target = titles.get(key(match[1] || match[2]));
          if (!target || target.id === self) continue;
          targets.add(target.id);
          parts.push({ type:'text', value:text.slice(start,match.index) },
            { type:'link', url:'#wiki-'+target.id, children:[{type:'text',value:match[1] || match[0]}] });
          start = match.index + match[0].length;
        }
        return start ? [...parts, {type:'text', value:text.slice(start)}] : [child];
      });
    }
    visit(tree);
    return [...targets];
  };
}

export function knowledgeIndex(rows) {
  const files = rows.filter(f => f.type === 'file');
  const index = new Map();
  const counts = new Map();
  for (const f of files) {
    const text = f.body || '';
    const tags = f.wiki_tags ?? infer(f.name,text);
    const outgoing = wikiLinks(files,f.id)(parser.parse(text));
    const terms = new Set((f.name.match(/[A-Za-z][A-Za-z0-9-]{2,}|[\p{Script=Han}]{2,}/gu)||[])
      .flatMap(word => /^[a-z]/i.test(word) ? [key(word)] : Array.from({length:word.length-1},(_,i)=>word.slice(i,i+2))));
    for (const t of tags) counts.set(key(t), (counts.get(key(t))||0)+1);
    index.set(f.id,{tags,outgoing,incoming:[],terms});
  }
  for (const [id,item] of index) for (const target of item.outgoing) index.get(target).incoming.push(id);
  return rows.map(({body,wiki_tags,...row}) => {
    if (row.type !== 'file') return row;
    const {tags,incoming,outgoing,terms} = index.get(row.id);
    const skip = new Set([row.id,...incoming,...outgoing]);
    const related = files.filter(f=>!skip.has(f.id)).map(f=>{
      const other=index.get(f.id);
      const shared=tags.filter(t=>other.tags.some(v=>key(v)===key(t)));
      const words=[...terms].filter(t=>other.terms.has(t));
      const same=!!row.parent_id && row.parent_id===f.parent_id;
      const score=shared.reduce((n,t)=>n+2+4/counts.get(key(t)),0)+Math.min(3,words.length)*1.5+(same?1:0);
      const reason=shared.length ? shared.slice(0,2).join(' · ') : words.length ? '标题含「'+words[0]+'」' : '同一目录';
      return {id:f.id,score,reason};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,4);
    return {...row,tags,manual:wiki_tags!=null,incoming,outgoing,related};
  });
}
