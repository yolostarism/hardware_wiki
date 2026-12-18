import { unified } from 'unified';
import parse from 'remark-parse';
import math from 'remark-math';
import gfm from 'remark-gfm';

const parser = unified().use(parse).use(math).use(gfm);

export function formatMarkdownSpacing(source) {
  const edits = [];
  function visit(node) {
    if (node.type === 'text') {
      const start = node.position.start.offset;
      const end = node.position.end.offset;
      const original = source.slice(start, end);
      const next = original.split(/(\[\[[^\]\n]+\]\]|《[^《》\n]+》)/g).map((value,i) => i%2 ? value : value.replace(/(\p{Script=Han})([A-Za-z0-9])/gu, '$1 $2')
        .replace(/([A-Za-z0-9])(\p{Script=Han})/gu, '$1 $2')).join('');
      if (original !== next) edits.push([start, end, next]);
    } else if (!['link', 'linkReference', 'image', 'imageReference'].includes(node.type)) {
      node.children?.forEach(visit);
    }
  }
  visit(parser.parse(source));
  return edits.reverse().reduce((s, [a, b, text]) => s.slice(0, a) + text + s.slice(b), source);
}
