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

const USERLAND_SCRIPTS = ['src/userland/bint.js', 'src/userland/userland.js'];
const KERNEL_SCRIPTS = ['src/kernel/memory.js', 'src/kernel/payload.js'];
//#endregion
//#region Loading
function load_script(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    document.head.appendChild(script);
  });
}

async function load_scripts(scripts) {
  for (const src of scripts) await load_script(src);
}

async function load_file(src) {
  const response = await fetch(src);

  if (!response.ok) throw new Error(`HTTP ${response.status}: ${src}`);
  return new Uint8Array(await response.arrayBuffer());
}
//#endregion
//#region Kernel
class Userland {
  async load() {
    await load_scripts(USERLAND_SCRIPTS);
    userland_main();
  }
}

class Kernel {
  profile() { return []; }
  scripts() { return KERNEL_SCRIPTS; }

  async load() {
    await load_scripts(this.scripts());
    await exploit_main();
  }
}

class Relapse extends Kernel {
  profile() { return ['src/kernel/relapse/offsets.js']; }
  scripts() { return [...super.scripts(), 'src/kernel/relapse/relapse.js']; }
}

//#endregion
//#region Error
function report_error(error, source, line, column) {
  let msg = error && error.stack ? error.stack : String(error);
  if (source) msg += `\n@${source}:${line}:${column}`;

  if (typeof logger === 'undefined') console.error(msg);
  else logger.error(msg);
}

window.onerror = (message, source, line, column, error) => {
  report_error(error ?? message, source, line, column);
  return true;
};

window.onunhandledrejection = (event) => report_error(event.reason);
//#endregion
//#region Main
async function main() {
  await load_script('src/misc.js');
  logger.init();
  version.init();

  const firmware = version.toString();
  if (firmware === '13.60') {
    await runRelapse();
    return;
  }

  await load_scripts(CHAIN_SCRIPTS);
  await runExploit();
}

async function runRelapse() {
  const kernel = new Relapse();
  await load_scripts(kernel.profile());
  await new Userland().load();
  await kernel.load();
  await find_all_proc();
  if ((await fn.setuid.invoke(0)) === -1) {
    await jailbreak();
    await post_jailbreak();
  }
}

main().catch((error) => report_error(error));
//#endregion
