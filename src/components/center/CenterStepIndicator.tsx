// src/components/center/CenterStepIndicator.tsx
import { CENTER_STEP_TITLES } from "@/lib/centerForm";

/** "1 Center Details — 2 Business Rules" progress dots above the form. */
export function CenterStepIndicator({ current }: { current: number }) {
  return (
    <div className="mb-6 flex items-center gap-2">
      {CENTER_STEP_TITLES.map((title, index) => {
        const step = index + 1;
        const active = step === current;
        const done = step < current;

        return (
          <div key={step} className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div
                className={[
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : done
                      ? "border-primary/30 bg-primary/20 text-primary"
                      : "border-border bg-muted text-muted-foreground",
                ].join(" ")}
              >
                {step}
              </div>
              <span
                className={[
                  "hidden text-sm sm:inline",
                  active
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground",
                ].join(" ")}
              >
                {title}
              </span>
            </div>
            {index < CENTER_STEP_TITLES.length - 1 && (
              <div className="h-px w-6 bg-border" />
            )}
          </div>
        );
      })}
    </div>
  );
}