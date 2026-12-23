//#region Constants
const CHAIN_SCRIPTS = [
  'src/chain/profiles.js',
  'src/chain/notify.js',
  'src/chain/rop.js',
  'src/chain/heap.js',
  'src/chain/fake.js',
  'src/chain/calibrate.js',
  'src/chain/exploit.js',
];
//#endregion
//#region Handlers
window.onerror = function (message, source, line, column, error) {
  let msg = message;

  if (error && error.stack) {
    msg += `\n${error.stack}`;
  } else {
    msg += `\n@${source}:${line}:${column}`;
  }

  if (typeof logger === 'undefined') console.error(msg);
  else logger.error(msg);
  return true;
};

window.onunhandledrejection = function (event) {
  const err = event.reason;
  let msg = err && err.message ? err.message : String(err);

  if (err && err.stack) {
    msg += `\n${err.stack}`;
  }

  if (typeof logger === 'undefined') console.error(msg);
  else logger.error(msg);
};
//#endregion
//#region Loading
function load_script(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      reject(new Error(`Failed to load script: ${src}`));
    };
    document.head.appendChild(script);
  });
}

async function main() {
  await load_script('src/misc.js');
  logger.init();
  for (const src of CHAIN_SCRIPTS) await load_script(src);
  await runExploit();
}

main().catch((error) => {
  const msg = error && error.message ? error.message : String(error);
  if (typeof logger === 'undefined') console.error(msg);
  else logger.error(msg);
});
//#endregion
