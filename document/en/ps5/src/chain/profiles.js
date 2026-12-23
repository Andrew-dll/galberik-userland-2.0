//#region Constants
const LAYOUT = {
  stringLen: 828,
  bucketSize: 104,
  bucketCount: 8,
  valueCharOffset: 68,
  bucketStride: 104,
  unicodeRangeMax: 0x10ffff,
  chars: 828,
  dataDelta: 20,
  triggerChar: 0x30,
  glyphValue: 2,
  objects: {
    sf: 0x004,
    font: 0x17c,
    glyphPage: 0x230,
    accessor: 0x278,
    ranges: 0x14c,
    table: 0x31c,
    hashTable: 0x1ac,
    r1: 0x134,
    r2: 0x13c,
    backend: 0x164,
    backendFn: 0x174,
  },
  notifySize: 0xc30,
  inlineRequestOffset: 0x2a4,
};

const TUNING = {
  keysInGetter: 5,
  spray: 32,
  finalSpray: 64,
};

const OFFSETS_13_60 = {
      wk_ret: 0x1750,
      wk_pop_rax_ret: 0x3c98e,
      wk_pop_rdi_ret: 0x288b2,
      wk_pop_rsi_ret: 0x1ee7a,
      wk_pop_rdx_ret: 0xfa7a2,
      wk_pop_rcx_ret: 0x80597,
      wk_store_rax_ret: 0x3881f,
      wk_load_rax_rdi_ret: 0x9b497,
      wk_pop_r14_ret: 0x1ee79,
      wk_leave_ret: 0x10d3e3,
      wk_ret_true: 0x96cd1,
      wk_pivot: 0x2ab6cbe,
      wk_errno_got: 0x334e230,
      lk_errno: 0xf7d0,
      lk_getpid: 0x1b860,
      lk_notify: 0x48b0,
      vtable_css_font_accessor: 0x317bc48,
      vtable_trivial_font_accessor: 0x317bc88,
      add_rax_rcx_ret: 0x319fe4,
      push_rax_ret: 0x566c,
      jmp_rcx: 0x8367,
};

const OFFSETS_14_00 = {
      wk_ret: 0xba644,
      wk_pop_rax_ret: 0xba643,
      wk_pop_rdi_ret: 0x288b2,
      wk_pop_rsi_ret: 0x1ee7a,
      wk_pop_rdx_ret: 0x29420c,
      wk_pop_rcx_ret: 0x80537,
      wk_store_rax_ret: 0x22c6ea,
      wk_load_rax_rdi_ret: 0x24cad6,
      wk_pop_r14_ret: 0x1ee79,
      wk_leave_ret: 0x145f3c,
      wk_ret_true: 0x97021,
      wk_pivot: 0x2ab821e,
      wk_errno_got: 0x3352240,
      lk_errno: 0xf890,
      lk_getpid: 0x1ba50,
      lk_notify: 0x49a0,
      vtable_css_font_accessor: 0x3180c10,
      vtable_trivial_font_accessor: 0x3180c50,
      add_rax_rcx_ret: 0x319f24,
      push_rax_ret: 0x8e013,
      jmp_rcx: 0x746fb,
};

const OFFSETS_14_20 = {
      wk_ret: 0xba4a4,
      wk_pop_rax_ret: 0xba4a3,
      wk_pop_rdi_ret: 0x288b2,
      wk_pop_rsi_ret: 0x1ee7a,
      wk_pop_rdx_ret: 0x29411c,
      wk_pop_rcx_ret: 0x804d7,
      wk_store_rax_ret: 0x22c55a,
      wk_load_rax_rdi_ret: 0x24c9e6,
      wk_pop_r14_ret: 0x1ee79,
      wk_leave_ret: 0x145cbc,
      wk_ret_true: 0x96e91,
      wk_pivot: 0x2ab5c5e,
      wk_errno_got: 0x33522b0,
      lk_errno: 0xf890,
      lk_getpid: 0x1ba50,
      lk_notify: 0x49a0,
      vtable_css_font_accessor: 0x31808f0,
      vtable_trivial_font_accessor: 0x3180930,
      add_rax_rcx_ret: 0x319e94,
      push_rax_ret: 0x8dfb3,
      jmp_rcx: 0x7469b,
};

const OFFSETS_14_40 = {
      wk_ret: 0x2bc4,
      wk_pop_rax_ret: 0x2bc3,
      wk_pop_rdi_ret: 0x26d19,
      wk_pop_rsi_ret: 0xdaa,
      wk_pop_rdx_ret: 0x90362,
      wk_pop_rcx_ret: 0x49797,
      wk_store_rax_ret: 0x413da,
      wk_load_rax_rdi_ret: 0x5cc66,
      wk_pop_r14_ret: 0xda9,
      wk_leave_ret: 0xeeec,
      wk_ret_true: 0x4e9e0,
      wk_pivot: 0x2acc47e,
      wk_errno_got: 0x336a3c0,
      lk_errno: 0xf890,
      lk_getpid: 0x1ba50,
      lk_notify: 0x49a0,
      vtable_css_font_accessor: 0x3198de8,
      vtable_trivial_font_accessor: 0x3198e28,
      add_rax_rcx_ret: 0x56884,
      push_rax_ret: 0x38e43,
      jmp_rcx: 0x376b0,
};

const PROFILES = {
  '13.60': { firmware: '13.60', offsets: OFFSETS_13_60 },
  '14.00': { firmware: '14.00', offsets: OFFSETS_14_00 },
  '14.10': { firmware: '14.10', offsets: OFFSETS_14_00 },
  '14.20': { firmware: '14.20', offsets: OFFSETS_14_20 },
  '14.22': { firmware: '14.22', offsets: OFFSETS_14_20 },
  '14.23': { firmware: '14.23', offsets: OFFSETS_14_20 },
  '14.40': { firmware: '14.40', offsets: OFFSETS_14_40 },
  '14.42': { firmware: '14.42', offsets: OFFSETS_14_40 },
};

let selectedProfile = undefined;
//#endregion
//#region Selection
function selectProfile(firmware) {
  if (!firmware || !Object.hasOwn(PROFILES, firmware)) {
    fail('Unsupported firmware: ' + String(firmware));
  }

  selectedProfile = PROFILES[firmware];
  return selectedProfile;
}

function activeProfile() {
  if (!selectedProfile) fail('Firmware profile is not selected; call selectProfile(firmware) first');
  return selectedProfile;
}

function activeOffsets() {
  return activeProfile().offsets;
}

function activeLayout() {
  return LAYOUT;
}
//#endregion
