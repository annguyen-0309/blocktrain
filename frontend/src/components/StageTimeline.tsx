import { Block, Stage } from '../types';

const labels: Record<string, string> = { GIEO_TRONG: 'Gieo trồng', THU_HOACH: 'Thu hoạch', DONG_GOI: 'Đóng gói', PHAN_PHOI: 'Phân phối' };
function stageLabel(stage: Stage) { return labels[stage] || stage.replace(/_/g, ' '); }

export default function StageTimeline({ blocks, workflow }: { blocks: Block[]; workflow?: string[] }) {
  const stages = Array.from(new Set(blocks.map((block) => block.stage))).sort((left, right) => {
    const leftIndex = workflow?.indexOf(left) ?? -1;
    const rightIndex = workflow?.indexOf(right) ?? -1;
    return (leftIndex < 0 ? Number.MAX_SAFE_INTEGER : leftIndex) - (rightIndex < 0 ? Number.MAX_SAFE_INTEGER : rightIndex);
  });
  return <div className="space-y-4">{stages.map((stage, index) => { const block = blocks.find((item) => item.stage === stage); return <div key={`${stage}-${index}`} className="relative flex gap-4"><div className={`z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${block ? 'bg-blue-700 text-white' : 'bg-slate-200 text-slate-400'}`}>{index + 1}</div><div className="flex-1 rounded-xl border bg-white p-4 shadow-sm"><div className="flex justify-between"><h3 className="font-semibold text-navy">{stageLabel(stage)}</h3><span className="text-xs text-slate-400">{block ? new Date(block.timestamp).toLocaleString('vi-VN') : 'Chưa cập nhật'}</span></div>{block ? <pre className="mt-3 overflow-auto whitespace-pre-wrap text-xs leading-5 text-slate-600">{JSON.stringify(block.data, null, 2)}</pre> : <p className="mt-2 text-sm text-slate-400">Chặng này chưa có dữ liệu.</p>}</div></div>; })}</div>;
}
