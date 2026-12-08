"use client";

import { useState } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";

type Stage = "Funded" | "Submitted" | "Released";

const stages: Stage[] = ["Funded", "Submitted", "Released"];

const stageCopy: Record<Stage, { action: string; note: string }> = {
  Funded: {
    action: "Preview work submitted",
    note: "The example milestone is funded. The freelancer can now submit a delivery link.",
  },
  Submitted: {
    action: "Preview client approval",
    note: "A delivery has been submitted in this example. The client reviews it before releasing payment.",
  },
  Released: {
    action: "Preview complete",
    note: "This example is marked paid. No wallet transaction was sent.",
  },
};

export function MilestoneDemo() {
  const [stage, setStage] = useState<Stage>("Funded");
  const stageIndex = stages.indexOf(stage);

  function advancePreview() {
    if (stageIndex < stages.length - 1) setStage(stages[stageIndex + 1]);
  }

  return (
    <div data-ui className="w-full rounded-lg bg-[#111114] p-5 text-[#F1F4F3] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[#B8B6B1]">Interactive preview · sample data</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
            Website redesign
          </h2>
        </div>
        <span className="rounded-full bg-[#24211D] px-3 py-1.5 text-[13px] font-medium text-[#E0B17D]">
          {stage}
        </span>
      </div>

      <div className="mt-7 flex flex-wrap items-end justify-between gap-5 rounded-md bg-[#09090B] p-4 sm:p-5">
        <div>
          <p className="text-[13px] text-[#A7A39C]">Milestone amount</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
            2,400 <span className="text-base font-medium text-[#B8B6B1]">USDC</span>
          </p>
        </div>
        <p className="text-sm text-[#B8B6B1]">Example · due in 14 days</p>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2" aria-label="Example milestone progress">
        {stages.map((item, index) => {
          const complete = index <= stageIndex;
          return (
            <div key={item} className="min-w-0">
              <div className={`h-1.5 rounded-full ${complete ? "bg-[#C8925A]" : "bg-[#343238]"}`} />
              <p className={`mt-2 truncate text-[13px] ${complete ? "text-[#F1F4F3]" : "text-[#A7A39C]"}`}>
                {item}
              </p>
            </div>
          );
        })}
      </div>

      <p className="mt-5 min-h-14 text-sm leading-6 text-[#C8C4BC]" aria-live="polite">
        {stageCopy[stage].note}
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={advancePreview}
          disabled={stage === "Released"}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#C8925A] px-4 text-sm font-semibold text-[#09090B] transition hover:bg-[#D9A46D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8925A] disabled:cursor-default disabled:bg-[#343238] disabled:text-[#B8B6B1]"
        >
          {stage === "Released" ? <Check aria-hidden="true" className="h-4 w-4" /> : null}
          {stageCopy[stage].action}
          {stage !== "Released" ? <ArrowRight aria-hidden="true" className="h-4 w-4" /> : null}
        </button>
        <button
          type="button"
          onClick={() => setStage("Funded")}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium text-[#C8C4BC] transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8925A]"
        >
          <RotateCcw aria-hidden="true" className="h-4 w-4" /> Restart
        </button>
      </div>
      <p className="mt-4 text-[13px] leading-5 text-[#A7A39C]">
        Preview only. This does not connect a wallet or create an on-chain transaction.
      </p>
    </div>
  );
}
