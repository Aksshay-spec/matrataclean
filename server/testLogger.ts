import { logger } from "./shared/logger/logger";

async function run() {
  await logger.logSystem({
    module: "TEST",
    event: "LOGGER_TEST",
    message: "Logger test successful",
  });

  console.log("Logger test completed");
}

run();