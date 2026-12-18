'use client';

import { useEffect, useRef, useState } from 'react';
import { recoveryList, previewRevision, restoreTree, updateDocument } from './actions';

const stamp = value => value ? new Date(value).toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' }) : '时间未知';

export default function Recovery({ doc, onClose, onRestored }) {
  const dialog = useRef(null);
  const [rows, setRows] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    let live = true;
    recoveryList(doc?.id || null).then(res => {
      if (!live) return;
      if (res.success) setRows(res.rows);
      else setError('无法读取，请确认登录状态。');
    }).catch(() => { if (live) setError('读取失败，请稍后重试。'); });
    return () => { live = false; node.close(); };
  }, [doc]);

  async function run(task) {
    setBusy(true);
    setError('');
    try { await task(); } catch { setError('操作未确认，请刷新后核对。'); }
    finally { setBusy(false); }
  }

  function restore(row) {
    if (!window.confirm(doc ? '恢复这份正文？当前正文也会保留为历史版本。' : '将「' + row.name + '」恢复到原位置？')) return;
    run(async () => {
      const res = doc ? await updateDocument(doc.id, preview.content, doc.updatedAt) : await restoreTree(row.id);
      if (!res.success) { setError(res.error || '恢复失败，请刷新重试。'); return; }
      onRestored(doc ? { content: preview.content, updatedAt: res.updatedAt } : null);
    });
  }

  return <dialog ref={dialog} aria-label={doc ? '历史版本' : '回收站'} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
    className="m-auto w-[min(94vw,680px)] rounded-2xl bg-white text-zinc-900 shadow-xl backdrop:bg-black/40 dark:bg-zinc-900 dark:text-zinc-100">
    <div className="flex max-h-[82dvh] flex-col">
      <header className="flex items-start justify-between gap-4 border-b border-zinc-200 p-5 dark:border-zinc-700">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{doc ? '历史版本 · ' + doc.name : '回收站'}</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{doc ? '北京时间 · 选择旧版预览 Markdown 正文，恢复后仍可回退。' : '按原目录恢复，文件夹内的内容会一起恢复。'}</p>
        </div>
        <button className="shrink-0 rounded-md border px-3 py-1 text-sm" disabled={busy} onClick={onClose}>关闭</button>
      </header>
      {error && <p role="alert" className="px-5 pt-4 text-sm text-red-500">{error}</p>}
      <div className="overflow-y-auto px-5 py-3">
        {!rows && !error && <p className="py-6 text-sm">正在读取…</p>}
        {rows?.length === 0 && <p className="py-10 text-center text-sm text-zinc-500">{doc ? '暂无旧版。下次更改正文并保存后，原文会出现在这里。' : '回收站为空'}</p>}
        {preview ? <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <button disabled={busy} onClick={() => { setPreview(null); setError(''); }}>‹ 全部版本</button>
            <span>{stamp(preview.stamp)}</span>
            <button className="rounded-md bg-blue-600 px-3 py-2 text-white disabled:opacity-50" disabled={busy || preview.content === doc.content} onClick={() => restore(preview)}>{preview.content === doc.content ? '与当前正文相同' : '恢复此版本'}</button>
          </div>
          <pre className="whitespace-pre-wrap break-words rounded-lg bg-zinc-50 p-4 text-sm leading-6 dark:bg-zinc-800">{preview.content || '（空白正文）'}</pre>
        </> : rows?.map(row => <div key={row.id} className="flex items-center justify-between gap-4 border-b border-zinc-100 py-3 last:border-0 dark:border-zinc-800">
          <div className="min-w-0">
            <p className="break-words text-sm font-medium">{doc ? stamp(row.stamp) : row.name}</p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{doc ? row.size + ' 字' : (row.parent || '根目录') + ' · ' + (row.type === 'folder' ? '目录及内容共 ' + row.size + ' 项' : '文章') + ' · ' + stamp(row.stamp)}</p>
          </div>
          <button disabled={busy} className="shrink-0 rounded-md border px-3 py-1.5 text-sm text-blue-600 dark:text-blue-400" onClick={() => doc ? run(async () => {
            const res = await previewRevision(doc.id, row.id);
            if (!res.success) { setError('无法读取此版本。'); return; }
            setPreview({ ...row, content: res.content });
          }) : restore(row)}>{doc ? '预览' : '恢复'}</button>
        </div>)}
      </div>
    </div>
  </dialog>;
}
