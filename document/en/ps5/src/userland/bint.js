//#region Classes
class BInt {
  constructor(...args) {
    let lo = 0;
    let hi = 0;

    switch (args.length) {
      case 0:
        break;
      case 1: {
        let value = args[0];

        switch (typeof value) {
          case 'number':
            if (!Number.isInteger(value)) {
              throw new TypeError(`Value ${value} is not an integer !!`);
            }

            lo = value >>> 0;
            hi = Math.floor(value / 0x100000000) >>> 0;
            break;
          case 'string':
            if (value.startsWith('0x')) {
              value = value.slice(2);
            }

            if (value.length > 0x10 || !BInt.Hex.test(value)) {
              throw new RangeError(`String ${value} is not valid hex !!`);
            }

            value = value.padStart(16, '0');
            hi = parseInt(value.slice(0, 8), 16);
            lo = parseInt(value.slice(8), 16);
            break;
          default:
            throw new TypeError(`Unsupported value ${value} !!`);
        }
        break;
      }
      case 2:
        hi = args[0];
        lo = args[1];

        if (!Number.isInteger(hi) || !Number.isInteger(lo)) {
          throw new RangeError('Values must be integers !!');
        }

        hi >>>= 0;
        lo >>>= 0;
        break;
      default:
        throw new TypeError('Unsupported input !!');
    }

    this.lo = lo;
    this.hi = hi;
  }

  get i() {
    return (this.hi | 0) * 0x100000000 + this.lo;
  }

  toString() {
    return '0x' + this.hi.toString(16).padStart(8, '0') + this.lo.toString(16).padStart(8, '0');
  }

  eq(value) {
    value = BInt.from(value);
    return this.hi === value.hi && this.lo === value.lo;
  }

  neq(value) {
    value = BInt.from(value);
    return this.hi !== value.hi || this.lo !== value.lo;
  }

  add(value) {
    value = BInt.from(value);

    const lo = this.lo + value.lo;
    const c = lo > 0xffffffff ? 1 : 0;
    const hi = this.hi + value.hi + c;

    if (hi > 0xffffffff) {
      throw new RangeError('add overflowed !!');
    }

    return BInt.New(hi, lo);
  }

  sub(value) {
    value = BInt.from(value);

    if (this.hi < value.hi || (this.hi === value.hi && this.lo < value.lo)) {
      throw new RangeError('sub underflowed !!');
    }

    const b = this.lo < value.lo ? 1 : 0;

    return BInt.New(this.hi - value.hi - b, this.lo - value.lo);
  }

  and(value) {
    value = BInt.from(value);

    return BInt.New((this.hi & value.hi) >>> 0, (this.lo & value.lo) >>> 0);
  }
}
//#endregion
//#region Extensions
Number.prototype.alignUp = function (alignment) {
  const mask = alignment - 1;
  return (this + mask) & ~mask;
};

Number.prototype.hex = function () {
  return `0x${this.toString(16)}`;
};

DataView.prototype.getBInt = function (byteOffset, littleEndian = false) {
  const lo = DataView.prototype.getUint32.call(this, byteOffset, littleEndian);
  const hi = DataView.prototype.getUint32.call(this, byteOffset + 4, littleEndian);

  return littleEndian ? BInt.New(hi, lo) : BInt.New(lo, hi);
};

DataView.prototype.setBInt = function (byteOffset, value, littleEndian = false) {
  value = BInt.from(value);

  if (littleEndian) {
    DataView.prototype.setUint32.call(this, byteOffset, value.lo, true);
    DataView.prototype.setUint32.call(this, byteOffset + 4, value.hi, true);
  } else {
    DataView.prototype.setUint32.call(this, byteOffset, value.hi, false);
    DataView.prototype.setUint32.call(this, byteOffset + 4, value.lo, false);
  }
};

ArrayBuffer.prototype.data = function () {
  return ab_data(this);
};

ArrayBuffer.prototype.fake = function (addr, len) {
  ab_fake(this, addr, len);
};

String.prototype.cstr = function () {
  const ab = mem.alloc_buffer(this.length + 1);
  const u8 = new Uint8Array(ab);

  for (let i = 0; i < this.length; i++) {
    u8[i] = this.charCodeAt(i) & 0xff;
  }

  u8[this.length] = 0;

  return ab.data();
};
//#endregion
//#region Static
BInt.Hex = /^[0-9a-fA-F]*$/;
BInt.New = function (hi, lo) {
  const value = new BInt();
  value.hi = hi >>> 0;
  value.lo = lo >>> 0;
  return value;
};
BInt.from = function (value) {
  return value instanceof BInt ? value : new BInt(value);
};

String.from = function (addr, len) {
  if (addr.eq(0)) return '';

  len = len ?? mem.strlen(addr);

  if (len === 0) return '';

  const u8 = new Uint8Array(len);

  mem.copy(u8.buffer.data(), addr, len);

  return new TextDecoder().decode(u8);
};

ArrayBuffer.from = function (addr, len = -1) {
  if (addr.eq(0)) {
    throw new RangeError('Empty addr !!');
  }

  const ab = mem.alloc_buffer(0);
  ab.fake(addr, len);

  return ab;
};
//#endregion
