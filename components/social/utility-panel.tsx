import { ShieldCheck } from "lucide-react";

import { Eyebrow, Panel } from "@/components/social/primitives";
import type { SafetyNotice, ServerRule } from "@/types/dashboard";

export function UtilityPanel({
  surfaceLabel,
  rules,
  notices,
}: {
  surfaceLabel: string;
  rules: ServerRule[];
  notices: SafetyNotice[];
}) {
  return (
    <div className="space-y-4">
      <Panel>
        <Eyebrow>{surfaceLabel} safety</Eyebrow>
        <div className="mt-4 space-y-3">
          {notices.map((notice) => (
            <div
              key={notice.id}
              className="rounded-[20px] border border-[#e2e7f3] bg-[#f8f9fd] p-4"
            >
              <p className="text-sm font-semibold text-[#26315b]">{notice.title}</p>
              <p className="mt-2 text-sm leading-6 text-[#697392]">{notice.detail}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#2aa37f]" />
          <Eyebrow className="text-[#277963]">{surfaceLabel} guidelines</Eyebrow>
        </div>
        <div className="mt-4 space-y-3">
          {rules.map((rule) => (
            <div key={rule.id} className="rounded-[20px] border border-[#e2e7f3] bg-[#f8f9fd] p-4">
              <p className="text-sm font-semibold text-[#26315b]">{rule.title}</p>
              <p className="mt-2 text-sm leading-6 text-[#697392]">{rule.detail}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
