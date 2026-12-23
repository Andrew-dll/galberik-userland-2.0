//#region Constants
const logger = {
  init() {
    this.console = document.getElementById('console');
  },
  info(msg) {
    this.log('[+]', `${msg}`);
  },
  error(msg) {
    this.log('[-]', `${msg}`);
  },
  log(prefix, msg) {
    if (!this.console) return;

    this.console.append(`${prefix} ${String(msg).replace(/\n/g, `\n${prefix} `)}\n`);
    this.console.scrollTop = this.console.scrollHeight;
  },
};

const version = {
  major: undefined,
  minor: undefined,

  init() {
    const ua = navigator.userAgent;

    logger.info(`Agent: ${ua}`);

    const match = /PlayStation\s+(\d+)[/ ](\d+)\.(\d+)/.exec(ua);
    if (!match) {
      throw new Error(`Unsupported user agent: ${ua}`);
    }

    const [, , major, minor] = match;

    this.major = Number.parseInt(major, 10);
    this.minor = Number.parseInt(minor, 16);
  },
  toString() {
    if (this.major === undefined || this.minor === undefined) {
      throw new Error('Version has not been initialized');
    }

    return `${this.major}.${this.minor.toString(16).padStart(2, '0')}`;
  },
};
//#endregion
//#region Errors
class ExploitError extends Error {
  constructor(message, data = null) {
    super(message);
    this.name = 'ExploitError';
    this.data = data;
  }
}

function fail(message, data = null) {
  throw new ExploitError(message, data);
}
//#endregion
//#region Bytes
function writeU8(buf, off, value) {
  buf[off] = value & 0xff;
}

function writeU16(buf, off, value) {
  buf[off] = value & 0xff;
  buf[off + 1] = (value >>> 8) & 0xff;
}

function writeU32(buf, off, value) {
  const v = value >>> 0;
  buf[off] = v & 0xff;
  buf[off + 1] = (v >>> 8) & 0xff;
  buf[off + 2] = (v >>> 16) & 0xff;
  buf[off + 3] = (v >>> 24) & 0xff;
}

function writeU64(buf, off, value) {
  let x = BigInt.asUintN(64, typeof value === 'bigint' ? value : BigInt(value));
  for (let i = 0; i < 8; i += 1) {
    buf[off + i] = Number(x & 0xffn);
    x >>= 8n;
  }
}

function readU32(buf, off) {
  return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
}

function readU64(buf, off) {
  let x = 0n;
  for (let i = 7; i >= 0; i -= 1) x = (x << 8n) | BigInt(buf[off + i] & 0xff);
  return x;
}

function toHex(value) {
  return `0x${BigInt.asUintN(64, BigInt(value)).toString(16)}`;
}
//#endregion
