import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CodeBlock({ code, copy, copied }: { code: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);
  const onCopy = () =>
    navigator.clipboard.writeText(code).then(() => {
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    });
  return (
    <div className="flex items-start gap-2 rounded-md border border-[#303030] bg-[#161616] p-2 pl-3.5 text-[#ededed]">
      <pre className="min-w-0 flex-1 overflow-x-auto py-1.5 whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[12.5px] leading-relaxed">{code}</pre>
      <button
        onClick={onCopy}
        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded border border-[#444444] bg-[#202020] px-2.5 text-[12px] text-[#cccccc] transition hover:text-white"
      >
        {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {done ? copied : copy}
      </button>
    </div>
  );
}
