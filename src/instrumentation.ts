export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "development") {
    const { watch } = await import("node:fs");
    const { execFile } = await import("node:child_process");
    let timer: NodeJS.Timeout;
    let running = false;
    let pending = false;

    function rebuild() {
      pending = running;
      if (running) return;
      running = true;
      execFile("jiti", ["scripts/write-graph.ts"], (error) => {
        if (error) console.error(error);
        running = false;
        if (pending) rebuild();
      });
    }

    watch("content/knowledge", { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(rebuild, 300);
    });
  }
}
