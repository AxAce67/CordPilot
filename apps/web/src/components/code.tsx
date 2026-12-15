import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CodeBlock({
  code,
  copy,
  copied,
  label,
}: {
  code: string;
  copy: string;
  copied: string;
  label?: string;
}) {
  const [done, setDone] = useState(false);
  const onCopy = () =>
    navigator.clipboard.writeText(code).then(() => {
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    });
  const block = (
    <div
      className={
        "flex items-start gap-2 border-[#303030] bg-[#161616] p-2 pl-3.5 text-[#ededed] " +
        (label ? "rounded-b-md border-x border-b" : "rounded-md border")
      }
    >
      <pre className="min-w-0 flex-1 overflow-x-auto py-1.5 whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[12.5px] leading-relaxed">
        {code}
      </pre>
      <button
        onClick={onCopy}
        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded border border-[#444444] bg-[#202020] px-2.5 text-[12px] text-[#cccccc] transition hover:text-white"
      >
        {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {done ? copied : copy}
      </button>
    </div>
  );
  if (!label) return block;
  return (
    <div>
      <p className="rounded-t-md border border-[#303030] bg-[#1d1d1d] px-3.5 py-1.5 font-mono text-[11.5px] text-[#a3a3a3]">
        {label}
      </p>
      {block}
    </div>
  );
}
