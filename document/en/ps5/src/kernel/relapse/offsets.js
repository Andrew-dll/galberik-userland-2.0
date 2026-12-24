//#region Constants
const RELAPSE_13_60 = {
  k_sysctl___kern_smp_cpus: 0x28cef60,
  k_route_output_rtmsg2_ret: 0xae2da0,
  k_ntpadj_lock: 0x1a9bab8,
  k_allproc: 0x3589e80,
  k_aio_table: 0xc48,
  k_dynlib_status: 0x140,
  lk_close: 0x1c310,
  lk__error: 0xf7d0,
  wk_pthread_create: 0x2ad7fa0,
  wk_pthread_join: 0x2ad7fe0,
  wk_expm1_builtin: 0x57850,
  wk___imp___error: 0x334e230,
  wk_TypedArray_m_mode: 0x28,
  wk_TypedArray_m_byteOffset: 0x20,
  wk_ArrayBuffer_m_contents_m_data: 0x10,
  wk_ArrayBuffer_m_contents_m_sizeInBytes: 0x30,
  wk_ArrayBuffer_m_contents_m_maxByteLength: 0x38,
  wk_JSFunction_m_function: 0x28,
  wk_JSGlobalObject_m_vm_topEntryFrame: 0x9cf0,
  wk_LEAVE_RET: 0x12a3433,
  wk_POP_R8_RET: 0x25624d0,
  wk_POP_R9_RET: 0x24535d2,
  wk_POP_RAX_RET: 0x22a12c6,
  wk_POP_RBP_RET: 0x1b9a8ea,
  wk_POP_RCX_RET: 0x153456b,
  wk_POP_RDX_RET: 0x1f2216,
  wk_POP_RDI_RET: 0x731acc,
  wk_POP_RSI_RET: 0x2ab2990,
  wk_POP_RSP_RET: 0x6e9aad,
  wk_MOV_QWORD_PTR_RDI_RAX_RET: 0x222eba0,
};

const RELAPSE_PROFILES = {
  '13.60': RELAPSE_13_60,
};

const impl = RELAPSE_PROFILES[version.toString()];

const k_proc_pid = 0xbc;
const k_filedesc_sizeof = 0x30;
const k_filedesc_fdt_ofiles = 8;
const k_pipe_sigio = 0xd8;
//#endregion
