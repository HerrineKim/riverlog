import { validateSnapshot } from "./contract";
import { it, expect } from "vitest";
import { makeFictionalStoreRecords } from "./fixture";
import { formatKstTime } from "./view-model";

it("matches device sources, collection cutoff and displayed schedules", () => {
  for (const { snapshot } of Object.values(makeFictionalStoreRecords())) {
    expect(validateSnapshot(snapshot).ok).toBe(true);
    for (const job of snapshot.automations) {
      expect(snapshot.sources.some((s) => s.ok && s.id === job.source)).toBe(true);
      for (const run of job.recentRuns)
        expect(Date.parse(run.finishedAt ?? run.startedAt)).toBeLessThanOrEqual(
          Date.parse(snapshot.collectedAt),
        );
      if (job.nextRunAt && job.everyMinutes === null)
        expect(job.scheduleText).toContain(formatKstTime(job.nextRunAt));
    }
  }
});
