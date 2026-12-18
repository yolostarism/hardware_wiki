'use client';
import { useState, useRef, useEffect } from 'react';
import { setWikiTags } from './actions';
import { Tags, Link2, ArrowUpRight } from 'lucide-react';

const chip = 'inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs text-teal-800 hover:border-teal-500 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300';
export function TagCloud({ files, select }) {
  const [expanded, expand] = useState(false);
  const groups = new Map();
  for (const f of files) for (const name of f.tags || []) {
    const k=name.toLowerCase();
    const entry=groups.get(k) || {name,count:0};
    entry.count++;
    groups.set(k,entry);
  }
  const items=[...groups.values()].sort((a,b)=>b.count-a.count);
  if (!items.length) return null;
  return <section aria-label="按标签浏览" className="mt-5 flex flex-wrap items-center gap-2">
    <span className="mr-1 inline-flex items-center gap-1 text-xs text-zinc-500"><Tags size={14}/> 按标签浏览</span>
    {items.slice(0,expanded ? undefined : 7).map(({name,count})=><button className={chip} key={name} onClick={()=>select(name)}>{name}<span className="opacity-65">{count}</span></button>)}
    {items.length>7 && <button className="p-1 text-xs text-zinc-500 hover:text-blue-600" onClick={()=>expand(!expanded)}>{expanded?'收起':'全部 '+items.length+' 个'}</button>}
  </section>;
}

export function NoteTags({ file, admin, select, refresh }) {
  const [value,setValue]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function apply(tags) {
    setBusy(true);
    setError('');
    try {
      const res=await setWikiTags(file.id,tags);
      if (!res.success) {setError(res.error); return;}
      await refresh();
      setValue(null);
    } catch { setError('未能确认保存结果，请刷新后重试。'); }
    finally { setBusy(false); }
  }
  const tags=file.tags || [];
  if (value!==null) return <form className="mt-3 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-700" onSubmit={e=>{e.preventDefault();if(!busy)apply(value.split(/[,，、\n]/).map(t=>t.trim()).filter(Boolean));}}>
    <label className="block text-xs text-zinc-500">文章标签 · 逗号分隔，最多 12 个
      <input autoFocus value={value} disabled={busy} onChange={e=>setValue(e.target.value)} placeholder="例如 STM32，选型，电源" className="mt-2 block w-full rounded border bg-transparent px-3 py-2 text-sm text-zinc-900 dark:text-white"/>
    </label>
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <button disabled={busy} className="rounded bg-teal-700 px-3 py-1.5 text-white">保存标签</button>
      <button disabled={busy} type="button" onClick={()=>setValue(null)}>取消</button>
      <button disabled={busy} type="button" className="ml-auto text-xs text-zinc-500" onClick={()=>apply(null)}>恢复自动标签</button>
    </div>
    {error && <p role="alert" className="mt-1 text-red-500">{error}</p>}
  </form>;
  return <div className="mt-3 flex flex-wrap items-center gap-2">
    {tags.map(t=><button key={t} className={chip} onClick={()=>select(t)}>#{t}</button>)}
    {admin && <button className="text-xs text-zinc-500 hover:text-blue-600" onClick={()=>{setValue(tags.join('，'));setError('');}}>{file.manual?'管理标签':tags.length?'调整自动标签':'+ 添加标签'}</button>}
  </div>;
}

export function Connections({ file, files, open }) {
  const byId=new Map(files.map(f=>[f.id,f]));
  const groups = [
    ['本文引用',(file.outgoing||[]).map(id=>({id}))],
    ['引用本文',(file.incoming||[]).map(id=>({id}))],
    ['相关文章',file.related||[]],
  ];
  return <div className="mt-10 grid gap-5">
    {groups.map(([title,items])=>items.length>0 && <section key={title} className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
      <h2 className="mb-2 text-sm font-semibold">{title} <span className="ml-1 font-normal text-zinc-400">{items.length}</span></h2>
      {items.map(({id,reason})=>byId.has(id)&&<button key={id} title={byId.get(id).path} onClick={()=>open(byId.get(id))} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
        <ArrowUpRight size={15} className="shrink-0 text-teal-600"/><span className="min-w-0 flex-1 break-words">{byId.get(id).name}</span>
        {reason && <span className="max-w-[40%] break-words text-xs text-zinc-500">{reason}</span>}
      </button>)}
    </section>)}
  </div>;
}

export function InsertLink({ files, current, insert, disabled }) {
  const ref=useRef(null);
  const [query,setQuery]=useState('');
  const [range,setRange]=useState([0,0]);
  const results=files.filter(f=>f.id!==current&&f.path.toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(()=>{setQuery('');},[current]);
  return <>
    <button disabled={disabled} className="inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs" onClick={()=>{
      const el=document.querySelector('.w-md-editor textarea');
      setRange([el?.selectionStart,el?.selectionEnd]);
      setQuery('');
      ref.current.showModal();
    }}><Link2 size={14}/>插入内链</button>
    <dialog ref={ref} aria-label="插入文章链接" onKeyDown={e=>{ e.stopPropagation(); if ((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s') e.preventDefault(); }} className="m-auto w-[min(92vw,540px)] rounded-xl bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-black/40 dark:bg-zinc-900 dark:text-zinc-100">
      <div className="mb-3 flex justify-between"><strong>插入内链</strong><button onClick={()=>ref.current.close()}>关闭</button></div>
      <input autoFocus className="w-full rounded-lg border bg-transparent px-3 py-2" placeholder="搜索文章名或目录" value={query} onChange={e=>setQuery(e.target.value)}/>
      <p className="my-3 text-xs text-zinc-500">选择文章后插入永久链接，也可以在正文输入 [[文章名]]。</p>
      <div className="max-h-[46vh] overflow-auto">
        {!results.length && <p>没有匹配的文章</p>}
        {results.map(f=><button key={f.id} className="block w-full rounded-lg p-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800" onClick={()=>{ref.current.close();insert(f,range)}}>
          <span className="block text-sm">{f.name}</span><span className="text-xs text-zinc-500">{f.path}</span>
        </button>)}
      </div>
    </dialog>
  </>;
}
