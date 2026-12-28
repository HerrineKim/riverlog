import { afterEach, expect, it, vi } from "vitest";
import { register } from "./instrumentation";

const { watch, execFile } = vi.hoisted(() => ({ watch: vi.fn(), execFile: vi.fn() }));
vi.mock("node:fs", () => ({ watch }));
vi.mock("node:child_process", () => ({ execFile }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("watches notes only in Node development and serializes bursts of edits", async () => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  vi.stubEnv("NODE_ENV", "production");
  await register();
  expect(watch).not.toHaveBeenCalled();
  vi.stubEnv("NODE_ENV", "development");
  await register();
  expect(watch).toHaveBeenCalledWith("content/knowledge", { recursive: true }, expect.any(Function));
  const firstWatchCall = watch.mock.calls[0];
  if (!firstWatchCall) throw new Error("Expected a watch call");
  const edit = firstWatchCall[2];
  edit();
  edit();
  vi.advanceTimersByTime(300);
  expect(execFile).toHaveBeenCalledTimes(1);
  edit();
  vi.advanceTimersByTime(300);
  expect(execFile).toHaveBeenCalledTimes(1);
  const firstExecCall = execFile.mock.calls[0];
  if (!firstExecCall) throw new Error("Expected an execFile call");
  firstExecCall[2](null);
  expect(execFile).toHaveBeenCalledTimes(2);
});
