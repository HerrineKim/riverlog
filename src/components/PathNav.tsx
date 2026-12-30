import type { ReactNode } from "react";
import IntentLink from "@/components/IntentLink";

interface Step {
  href: string;
  label: ReactNode;
}

const NAME = "경로";
const LINK = "hover:text-accent pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center";

function StepLink({ step, className = LINK }: { step: Step; className?: string }) {
  return (
    <IntentLink href={step.href} className={className}>
      {step.label}
    </IntentLink>
  );
}

/** Ancestors of the page, outermost first. The page itself is left out because its h1 follows. */
export function PathTrail({ steps }: { steps: Step[] }) {
  return (
    <nav aria-label={NAME} className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {steps.map((step, i) => (
          <li key={step.href} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>/</span>}
            <StepLink
              step={step}
              className={`${LINK} pointer-coarse:min-w-11 ${i === 0 ? "pointer-coarse:-ml-3.5 pointer-coarse:pl-3.5" : "pointer-coarse:-ml-1.5 pointer-coarse:pl-1.5"} ${i === steps.length - 1 ? "pointer-coarse:-mr-3.5 pointer-coarse:pr-3.5" : "pointer-coarse:-mr-1.5 pointer-coarse:pr-1.5"}`}
            />
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The way up from a page with a single ancestor. */
export function BackNav(step: Step) {
  return (
    <nav aria-label={NAME}>
      <StepLink step={step} className={`text-sm text-muted ${LINK}`} />
    </nav>
  );
}
