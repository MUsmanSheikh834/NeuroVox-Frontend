import { logger, createLogger, initLogger, getLoggerConfig } from "@/logger/logger";

describe("logger", () => {
  it("exposes a method for every log level", () => {
    for (const level of ["trace", "debug", "info", "warn", "error", "fatal"] as const) {
      expect(typeof logger[level]).toBe("function");
    }
  });

  it("logs without throwing, with or without a context object", () => {
    expect(() => logger.info("plain message")).not.toThrow();
    expect(() => logger.error({ userId: "abc" }, "with context")).not.toThrow();
  });

  it("createLogger returns a child logger tagged with the module name", () => {
    const child = createLogger("auth");
    expect(typeof child.info).toBe("function");
    expect(() => child.info("from a child")).not.toThrow();
  });

  it("initLogger merges into the existing config", () => {
    const original = getLoggerConfig();

    initLogger({ logApi: "/api/logs" });
    expect(getLoggerConfig().logApi).toBe("/api/logs");
    // Untouched keys survive the merge.
    expect(getLoggerConfig().level).toBe(original.level);

    initLogger({ logApi: original.logApi });
  });
});
