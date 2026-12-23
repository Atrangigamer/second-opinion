// Adapted from Tirion's draft. Use one run ID and the saved Omega checkpoint.
export async function recoverRound({run, pause, now, deadline, log}) {
  let result = await run();
  for (const delay of [15000, 30000, 60000]) {
    if (result.status !== "failed" || now() + delay >= deadline) break;
    log.write("RETRY", "resume failed round in " + delay + " ms");
    await pause(delay);
    if (now() >= deadline) break;
    result = await run();
  }
  return result;
}
