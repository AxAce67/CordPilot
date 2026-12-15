import type { ReactNode } from "react";
import { Mark } from "../../components/ui";
import { useI18n } from "../../i18n";

export function Chat({ prompt, children }: { prompt: string; children: ReactNode }) {
  const { lang } = useI18n();
  return (
    <div className="chat leading-[1.7]">
      <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-surface-2 px-4 py-3">
        <span className="sr-only">{lang === "ja" ? "あなた" : "You"}</span>{prompt}
      </p>
      <div className="mt-6 flex items-center gap-2 font-semibold">
        <Mark className="size-7" /> CordPilot
      </div>
      <div className="mt-2 sm:ml-9">{children}</div>
    </div>
  );
}
