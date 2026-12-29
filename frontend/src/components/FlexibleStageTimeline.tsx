import { Block } from '../types';

export default function FlexibleStageTimeline({ blocks, workflow }: { blocks: Block[]; workflow?: string[] }) {
  const ordered = workflow?.length
    ? workflow.map((stage) => blocks.find((block) => block.stage === stage)).filter((block): block is Block => !!block)
    : [...blocks].sort((a, b) => a.index - b.index);
  return <div className="space-y-4">{ordered.map((block, index) => <div key={block._id || `${block.batchCode}-${block.index}`} className="relative flex gap-4"><div className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-700 text-sm font-bold text-white">{index + 1}</div><div className="flex-1 rounded-xl border bg-white p-4 shadow-sm"><div className="flex justify-between gap-3"><h3 className="font-semibold text-navy">{block.stage}</h3><span className="text-xs text-slate-400">{new Date(block.timestamp).toLocaleString('vi-VN')}</span></div><pre className="mt-3 overflow-auto whitespace-pre-wrap text-xs leading-5 text-slate-600">{JSON.stringify(block.data, null, 2)}</pre></div></div>)}{!ordered.length && <p className="text-sm text-slate-400">Chưa có chặng nào.</p>}</div>;
}
