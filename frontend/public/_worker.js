// Pages advanced-mode worker: serves pipeline data snapshots from R2 at
// /data/*, proxies live The Graph Studio at /api/graph, live Sepolia
// resolver `text()` reads at /api/ens, and normalizes Bazantic gateway
// extensionless routes to the static .json assets Astro actually builds:
//   /api/constituencies       -> /api/constituencies.json
//   /api/constituencies/<slug> -> /api/constituencies/<slug>.json
//   /api/summary              -> /api/summary.json
//   /api/candidates/<id>      -> /api/candidates/<id>.json
//   /api/graph                -> POST → Subgraph Studio (live)
//   /api/ens                  -> GET  → eth_call text() on PermissionedResolver
// Unknown /api/* ids          -> JSON 404 (not the SPA HTML fallback)
// All other requests fall through to the static Astro assets.

import {
  DECISION_NOTE,
  QUEUE_NOTE,
  appendRequest,
  buildDecision,
  buildQueuedClaim,
  buildQueuedRequest,
  markDecided,
  parseCorrectionBody,
  publicCorrection,
  validateClaim,
  validateCorrection,
  validateDecision,
} from "./corrections-rules.mjs";

import {
  handleAuthCallback,
  handleAuthLogin,
  handleAuthLogout,
  handleAuthSession,
  handleAuthToken,
} from "./auth-workos.mjs";

const SUBGRAPH_STUDIO =
  "https://api.studio.thegraph.com/query/101650/civicord/v0.0.5";

const ENS_RESOLVER = "0xa90747f2d95a9c4d0cad151669a9af31a3cad630";
const ENS_PARENT = "civicord.eth";
const ENS_PARENT_NODE =
  "58cd121c6585c4277ede8c4346da1debf473ececccbc87b788e669ed80392499";
const SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
const TEXT_SELECTOR = "59d1d43c"; // keccak256("text(bytes32,string)")[:4]
const RESOLVE_SELECTOR = "9061b923"; // keccak256("resolve(bytes,bytes)")[:4] — hackathon resolver
const DEFAULT_TEXT_KEYS = ["url", "status", "vnd.civicord.person_name", "vnd.civicord.eac_demo"];

const corsJson = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, authorization",
};

/* vendor: js-sha3@0.9.3 keccak256 — https://github.com/emn178/js-sha3 (MIT) */
const keccak256Hex = (() => {
  const root = {};
  const module = { exports: root };
  const exports = root;
/**
 * [js-sha3]{@link https://github.com/emn178/js-sha3}
 *
 * @version 0.9.3
 * @author Chen, Yi-Cyuan [emn178@gmail.com]
 * @copyright Chen, Yi-Cyuan 2015-2023
 * @license MIT
 */
/*jslint bitwise: true */
(function () {
  'use strict';

  var INPUT_ERROR = 'input is invalid type';
  var FINALIZE_ERROR = 'finalize already called';
  var WINDOW = typeof window === 'object';
  var root = WINDOW ? window : {};
  if (root.JS_SHA3_NO_WINDOW) {
    WINDOW = false;
  }
  var WEB_WORKER = !WINDOW && typeof self === 'object';
  var NODE_JS = !root.JS_SHA3_NO_NODE_JS && typeof process === 'object' && process.versions && process.versions.node;
  if (NODE_JS) {
    root = global;
  } else if (WEB_WORKER) {
    root = self;
  }
  var COMMON_JS = !root.JS_SHA3_NO_COMMON_JS && typeof module === 'object' && module.exports;
  var AMD = typeof define === 'function' && define.amd;
  var ARRAY_BUFFER = !root.JS_SHA3_NO_ARRAY_BUFFER && typeof ArrayBuffer !== 'undefined';
  var HEX_CHARS = '0123456789abcdef'.split('');
  var SHAKE_PADDING = [31, 7936, 2031616, 520093696];
  var CSHAKE_PADDING = [4, 1024, 262144, 67108864];
  var KECCAK_PADDING = [1, 256, 65536, 16777216];
  var PADDING = [6, 1536, 393216, 100663296];
  var SHIFT = [0, 8, 16, 24];
  var RC = [1, 0, 32898, 0, 32906, 2147483648, 2147516416, 2147483648, 32907, 0, 2147483649,
    0, 2147516545, 2147483648, 32777, 2147483648, 138, 0, 136, 0, 2147516425, 0,
    2147483658, 0, 2147516555, 0, 139, 2147483648, 32905, 2147483648, 32771,
    2147483648, 32770, 2147483648, 128, 2147483648, 32778, 0, 2147483658, 2147483648,
    2147516545, 2147483648, 32896, 2147483648, 2147483649, 0, 2147516424, 2147483648];
  var BITS = [224, 256, 384, 512];
  var SHAKE_BITS = [128, 256];
  var OUTPUT_TYPES = ['hex', 'buffer', 'arrayBuffer', 'array', 'digest'];
  var CSHAKE_BYTEPAD = {
    '128': 168,
    '256': 136
  };


  var isArray = root.JS_SHA3_NO_NODE_JS || !Array.isArray
    ? function (obj) {
        return Object.prototype.toString.call(obj) === '[object Array]';
      }
    : Array.isArray;

  var isView = (ARRAY_BUFFER && (root.JS_SHA3_NO_ARRAY_BUFFER_IS_VIEW || !ArrayBuffer.isView))
    ? function (obj) {
        return typeof obj === 'object' && obj.buffer && obj.buffer.constructor === ArrayBuffer;
      }
    : ArrayBuffer.isView;

  // [message: string, isString: bool]
  var formatMessage = function (message) {
    var type = typeof message;
    if (type === 'string') {
      return [message, true];
    }
    if (type !== 'object' || message === null) {
      throw new Error(INPUT_ERROR);
    }
    if (ARRAY_BUFFER && message.constructor === ArrayBuffer) {
      return [new Uint8Array(message), false];
    }
    if (!isArray(message) && !isView(message)) {
      throw new Error(INPUT_ERROR);
    }
    return [message, false];
  }

  var empty = function (message) {
    return formatMessage(message)[0].length === 0;
  };

  var cloneArray = function (array) {
    var newArray = [];
    for (var i = 0; i < array.length; ++i) {
      newArray[i] = array[i];
    }
    return newArray;
  }

  var createOutputMethod = function (bits, padding, outputType) {
    return function (message) {
      return new Keccak(bits, padding, bits).update(message)[outputType]();
    };
  };

  var createShakeOutputMethod = function (bits, padding, outputType) {
    return function (message, outputBits) {
      return new Keccak(bits, padding, outputBits).update(message)[outputType]();
    };
  };

  var createCshakeOutputMethod = function (bits, padding, outputType) {
    return function (message, outputBits, n, s) {
      return methods['cshake' + bits].update(message, outputBits, n, s)[outputType]();
    };
  };

  var createKmacOutputMethod = function (bits, padding, outputType) {
    return function (key, message, outputBits, s) {
      return methods['kmac' + bits].update(key, message, outputBits, s)[outputType]();
    };
  };

  var createOutputMethods = function (method, createMethod, bits, padding) {
    for (var i = 0; i < OUTPUT_TYPES.length; ++i) {
      var type = OUTPUT_TYPES[i];
      method[type] = createMethod(bits, padding, type);
    }
    return method;
  };

  var createMethod = function (bits, padding) {
    var method = createOutputMethod(bits, padding, 'hex');
    method.create = function () {
      return new Keccak(bits, padding, bits);
    };
    method.update = function (message) {
      return method.create().update(message);
    };
    return createOutputMethods(method, createOutputMethod, bits, padding);
  };

  var createShakeMethod = function (bits, padding) {
    var method = createShakeOutputMethod(bits, padding, 'hex');
    method.create = function (outputBits) {
      return new Keccak(bits, padding, outputBits);
    };
    method.update = function (message, outputBits) {
      return method.create(outputBits).update(message);
    };
    return createOutputMethods(method, createShakeOutputMethod, bits, padding);
  };

  var createCshakeMethod = function (bits, padding) {
    var w = CSHAKE_BYTEPAD[bits];
    var method = createCshakeOutputMethod(bits, padding, 'hex');
    method.create = function (outputBits, n, s) {
      if (empty(n) && empty(s)) {
        return methods['shake' + bits].create(outputBits);
      } else {
        return new Keccak(bits, padding, outputBits).bytepad([n, s], w);
      }
    };
    method.update = function (message, outputBits, n, s) {
      return method.create(outputBits, n, s).update(message);
    };
    return createOutputMethods(method, createCshakeOutputMethod, bits, padding);
  };

  var createKmacMethod = function (bits, padding) {
    var w = CSHAKE_BYTEPAD[bits];
    var method = createKmacOutputMethod(bits, padding, 'hex');
    method.create = function (key, outputBits, s) {
      return new Kmac(bits, padding, outputBits).bytepad(['KMAC', s], w).bytepad([key], w);
    };
    method.update = function (key, message, outputBits, s) {
      return method.create(key, outputBits, s).update(message);
    };
    return createOutputMethods(method, createKmacOutputMethod, bits, padding);
  };

  var algorithms = [
    { name: 'keccak', padding: KECCAK_PADDING, bits: BITS, createMethod: createMethod },
    { name: 'sha3', padding: PADDING, bits: BITS, createMethod: createMethod },
    { name: 'shake', padding: SHAKE_PADDING, bits: SHAKE_BITS, createMethod: createShakeMethod },
    { name: 'cshake', padding: CSHAKE_PADDING, bits: SHAKE_BITS, createMethod: createCshakeMethod },
    { name: 'kmac', padding: CSHAKE_PADDING, bits: SHAKE_BITS, createMethod: createKmacMethod }
  ];

  var methods = {}, methodNames = [];

  for (var i = 0; i < algorithms.length; ++i) {
    var algorithm = algorithms[i];
    var bits = algorithm.bits;
    for (var j = 0; j < bits.length; ++j) {
      var methodName = algorithm.name + '_' + bits[j];
      methodNames.push(methodName);
      methods[methodName] = algorithm.createMethod(bits[j], algorithm.padding);
      if (algorithm.name !== 'sha3') {
        var newMethodName = algorithm.name + bits[j];
        methodNames.push(newMethodName);
        methods[newMethodName] = methods[methodName];
      }
    }
  }

  function Keccak(bits, padding, outputBits) {
    this.blocks = [];
    this.s = [];
    this.padding = padding;
    this.outputBits = outputBits;
    this.reset = true;
    this.finalized = false;
    this.block = 0;
    this.start = 0;
    this.blockCount = (1600 - (bits << 1)) >> 5;
    this.byteCount = this.blockCount << 2;
    this.outputBlocks = outputBits >> 5;
    this.extraBytes = (outputBits & 31) >> 3;

    for (var i = 0; i < 50; ++i) {
      this.s[i] = 0;
    }
  }

  Keccak.prototype.update = function (message) {
    if (this.finalized) {
      throw new Error(FINALIZE_ERROR);
    }
    var result = formatMessage(message);
    message = result[0];
    var isString = result[1];
    var blocks = this.blocks, byteCount = this.byteCount, length = message.length,
      blockCount = this.blockCount, index = 0, s = this.s, i, code;

    while (index < length) {
      if (this.reset) {
        this.reset = false;
        blocks[0] = this.block;
        for (i = 1; i < blockCount + 1; ++i) {
          blocks[i] = 0;
        }
      }
      if (isString) {
        for (i = this.start; index < length && i < byteCount; ++index) {
          code = message.charCodeAt(index);
          if (code < 0x80) {
            blocks[i >> 2] |= code << SHIFT[i++ & 3];
          } else if (code < 0x800) {
            blocks[i >> 2] |= (0xc0 | (code >> 6)) << SHIFT[i++ & 3];
            blocks[i >> 2] |= (0x80 | (code & 0x3f)) << SHIFT[i++ & 3];
          } else if (code < 0xd800 || code >= 0xe000) {
            blocks[i >> 2] |= (0xe0 | (code >> 12)) << SHIFT[i++ & 3];
            blocks[i >> 2] |= (0x80 | ((code >> 6) & 0x3f)) << SHIFT[i++ & 3];
            blocks[i >> 2] |= (0x80 | (code & 0x3f)) << SHIFT[i++ & 3];
          } else {
            code = 0x10000 + (((code & 0x3ff) << 10) | (message.charCodeAt(++index) & 0x3ff));
            blocks[i >> 2] |= (0xf0 | (code >> 18)) << SHIFT[i++ & 3];
            blocks[i >> 2] |= (0x80 | ((code >> 12) & 0x3f)) << SHIFT[i++ & 3];
            blocks[i >> 2] |= (0x80 | ((code >> 6) & 0x3f)) << SHIFT[i++ & 3];
            blocks[i >> 2] |= (0x80 | (code & 0x3f)) << SHIFT[i++ & 3];
          }
        }
      } else {
        for (i = this.start; index < length && i < byteCount; ++index) {
          blocks[i >> 2] |= message[index] << SHIFT[i++ & 3];
        }
      }
      this.lastByteIndex = i;
      if (i >= byteCount) {
        this.start = i - byteCount;
        this.block = blocks[blockCount];
        for (i = 0; i < blockCount; ++i) {
          s[i] ^= blocks[i];
        }
        f(s);
        this.reset = true;
      } else {
        this.start = i;
      }
    }
    return this;
  };

  Keccak.prototype.encode = function (x, right) {
    var o = x & 255, n = 1;
    var bytes = [o];
    x = x >> 8;
    o = x & 255;
    while (o > 0) {
      bytes.unshift(o);
      x = x >> 8;
      o = x & 255;
      ++n;
    }
    if (right) {
      bytes.push(n);
    } else {
      bytes.unshift(n);
    }
    this.update(bytes);
    return bytes.length;
  };

  Keccak.prototype.encodeString = function (str) {
    var result = formatMessage(str);
    str = result[0];
    var isString = result[1];
    var bytes = 0, length = str.length;
    if (isString) {
      for (var i = 0; i < str.length; ++i) {
        var code = str.charCodeAt(i);
        if (code < 0x80) {
          bytes += 1;
        } else if (code < 0x800) {
          bytes += 2;
        } else if (code < 0xd800 || code >= 0xe000) {
          bytes += 3;
        } else {
          code = 0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(++i) & 0x3ff));
          bytes += 4;
        }
      }
    } else {
      bytes = length;
    }
    bytes += this.encode(bytes * 8);
    this.update(str);
    return bytes;
  };

  Keccak.prototype.bytepad = function (strs, w) {
    var bytes = this.encode(w);
    for (var i = 0; i < strs.length; ++i) {
      bytes += this.encodeString(strs[i]);
    }
    var paddingBytes = (w - bytes % w) % w;
    var zeros = [];
    zeros.length = paddingBytes;
    this.update(zeros);
    return this;
  };

  Keccak.prototype.finalize = function () {
    if (this.finalized) {
      return;
    }
    this.finalized = true;
    var blocks = this.blocks, i = this.lastByteIndex, blockCount = this.blockCount, s = this.s;
    blocks[i >> 2] |= this.padding[i & 3];
    if (this.lastByteIndex === this.byteCount) {
      blocks[0] = blocks[blockCount];
      for (i = 1; i < blockCount + 1; ++i) {
        blocks[i] = 0;
      }
    }
    blocks[blockCount - 1] |= 0x80000000;
    for (i = 0; i < blockCount; ++i) {
      s[i] ^= blocks[i];
    }
    f(s);
  };

  Keccak.prototype.toString = Keccak.prototype.hex = function () {
    this.finalize();

    var blockCount = this.blockCount, s = this.s, outputBlocks = this.outputBlocks,
      extraBytes = this.extraBytes, i = 0, j = 0;
    var hex = '', block;
    while (j < outputBlocks) {
      for (i = 0; i < blockCount && j < outputBlocks; ++i, ++j) {
        block = s[i];
        hex += HEX_CHARS[(block >> 4) & 0x0F] + HEX_CHARS[block & 0x0F] +
          HEX_CHARS[(block >> 12) & 0x0F] + HEX_CHARS[(block >> 8) & 0x0F] +
          HEX_CHARS[(block >> 20) & 0x0F] + HEX_CHARS[(block >> 16) & 0x0F] +
          HEX_CHARS[(block >> 28) & 0x0F] + HEX_CHARS[(block >> 24) & 0x0F];
      }
      if (j % blockCount === 0) {
        s = cloneArray(s);
        f(s);
        i = 0;
      }
    }
    if (extraBytes) {
      block = s[i];
      hex += HEX_CHARS[(block >> 4) & 0x0F] + HEX_CHARS[block & 0x0F];
      if (extraBytes > 1) {
        hex += HEX_CHARS[(block >> 12) & 0x0F] + HEX_CHARS[(block >> 8) & 0x0F];
      }
      if (extraBytes > 2) {
        hex += HEX_CHARS[(block >> 20) & 0x0F] + HEX_CHARS[(block >> 16) & 0x0F];
      }
    }
    return hex;
  };

  Keccak.prototype.arrayBuffer = function () {
    this.finalize();

    var blockCount = this.blockCount, s = this.s, outputBlocks = this.outputBlocks,
      extraBytes = this.extraBytes, i = 0, j = 0;
    var bytes = this.outputBits >> 3;
    var buffer;
    if (extraBytes) {
      buffer = new ArrayBuffer((outputBlocks + 1) << 2);
    } else {
      buffer = new ArrayBuffer(bytes);
    }
    var array = new Uint32Array(buffer);
    while (j < outputBlocks) {
      for (i = 0; i < blockCount && j < outputBlocks; ++i, ++j) {
        array[j] = s[i];
      }
      if (j % blockCount === 0) {
        s = cloneArray(s);
        f(s);
      }
    }
    if (extraBytes) {
      array[j] = s[i];
      buffer = buffer.slice(0, bytes);
    }
    return buffer;
  };

  Keccak.prototype.buffer = Keccak.prototype.arrayBuffer;

  Keccak.prototype.digest = Keccak.prototype.array = function () {
    this.finalize();

    var blockCount = this.blockCount, s = this.s, outputBlocks = this.outputBlocks,
      extraBytes = this.extraBytes, i = 0, j = 0;
    var array = [], offset, block;
    while (j < outputBlocks) {
      for (i = 0; i < blockCount && j < outputBlocks; ++i, ++j) {
        offset = j << 2;
        block = s[i];
        array[offset] = block & 0xFF;
        array[offset + 1] = (block >> 8) & 0xFF;
        array[offset + 2] = (block >> 16) & 0xFF;
        array[offset + 3] = (block >> 24) & 0xFF;
      }
      if (j % blockCount === 0) {
        s = cloneArray(s);
        f(s);
      }
    }
    if (extraBytes) {
      offset = j << 2;
      block = s[i];
      array[offset] = block & 0xFF;
      if (extraBytes > 1) {
        array[offset + 1] = (block >> 8) & 0xFF;
      }
      if (extraBytes > 2) {
        array[offset + 2] = (block >> 16) & 0xFF;
      }
    }
    return array;
  };

  function Kmac(bits, padding, outputBits) {
    Keccak.call(this, bits, padding, outputBits);
  }

  Kmac.prototype = new Keccak();

  Kmac.prototype.finalize = function () {
    this.encode(this.outputBits, true);
    return Keccak.prototype.finalize.call(this);
  };

  var f = function (s) {
    var h, l, n, c0, c1, c2, c3, c4, c5, c6, c7, c8, c9,
      b0, b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11, b12, b13, b14, b15, b16, b17,
      b18, b19, b20, b21, b22, b23, b24, b25, b26, b27, b28, b29, b30, b31, b32, b33,
      b34, b35, b36, b37, b38, b39, b40, b41, b42, b43, b44, b45, b46, b47, b48, b49;
    for (n = 0; n < 48; n += 2) {
      c0 = s[0] ^ s[10] ^ s[20] ^ s[30] ^ s[40];
      c1 = s[1] ^ s[11] ^ s[21] ^ s[31] ^ s[41];
      c2 = s[2] ^ s[12] ^ s[22] ^ s[32] ^ s[42];
      c3 = s[3] ^ s[13] ^ s[23] ^ s[33] ^ s[43];
      c4 = s[4] ^ s[14] ^ s[24] ^ s[34] ^ s[44];
      c5 = s[5] ^ s[15] ^ s[25] ^ s[35] ^ s[45];
      c6 = s[6] ^ s[16] ^ s[26] ^ s[36] ^ s[46];
      c7 = s[7] ^ s[17] ^ s[27] ^ s[37] ^ s[47];
      c8 = s[8] ^ s[18] ^ s[28] ^ s[38] ^ s[48];
      c9 = s[9] ^ s[19] ^ s[29] ^ s[39] ^ s[49];

      h = c8 ^ ((c2 << 1) | (c3 >>> 31));
      l = c9 ^ ((c3 << 1) | (c2 >>> 31));
      s[0] ^= h;
      s[1] ^= l;
      s[10] ^= h;
      s[11] ^= l;
      s[20] ^= h;
      s[21] ^= l;
      s[30] ^= h;
      s[31] ^= l;
      s[40] ^= h;
      s[41] ^= l;
      h = c0 ^ ((c4 << 1) | (c5 >>> 31));
      l = c1 ^ ((c5 << 1) | (c4 >>> 31));
      s[2] ^= h;
      s[3] ^= l;
      s[12] ^= h;
      s[13] ^= l;
      s[22] ^= h;
      s[23] ^= l;
      s[32] ^= h;
      s[33] ^= l;
      s[42] ^= h;
      s[43] ^= l;
      h = c2 ^ ((c6 << 1) | (c7 >>> 31));
      l = c3 ^ ((c7 << 1) | (c6 >>> 31));
      s[4] ^= h;
      s[5] ^= l;
      s[14] ^= h;
      s[15] ^= l;
      s[24] ^= h;
      s[25] ^= l;
      s[34] ^= h;
      s[35] ^= l;
      s[44] ^= h;
      s[45] ^= l;
      h = c4 ^ ((c8 << 1) | (c9 >>> 31));
      l = c5 ^ ((c9 << 1) | (c8 >>> 31));
      s[6] ^= h;
      s[7] ^= l;
      s[16] ^= h;
      s[17] ^= l;
      s[26] ^= h;
      s[27] ^= l;
      s[36] ^= h;
      s[37] ^= l;
      s[46] ^= h;
      s[47] ^= l;
      h = c6 ^ ((c0 << 1) | (c1 >>> 31));
      l = c7 ^ ((c1 << 1) | (c0 >>> 31));
      s[8] ^= h;
      s[9] ^= l;
      s[18] ^= h;
      s[19] ^= l;
      s[28] ^= h;
      s[29] ^= l;
      s[38] ^= h;
      s[39] ^= l;
      s[48] ^= h;
      s[49] ^= l;

      b0 = s[0];
      b1 = s[1];
      b32 = (s[11] << 4) | (s[10] >>> 28);
      b33 = (s[10] << 4) | (s[11] >>> 28);
      b14 = (s[20] << 3) | (s[21] >>> 29);
      b15 = (s[21] << 3) | (s[20] >>> 29);
      b46 = (s[31] << 9) | (s[30] >>> 23);
      b47 = (s[30] << 9) | (s[31] >>> 23);
      b28 = (s[40] << 18) | (s[41] >>> 14);
      b29 = (s[41] << 18) | (s[40] >>> 14);
      b20 = (s[2] << 1) | (s[3] >>> 31);
      b21 = (s[3] << 1) | (s[2] >>> 31);
      b2 = (s[13] << 12) | (s[12] >>> 20);
      b3 = (s[12] << 12) | (s[13] >>> 20);
      b34 = (s[22] << 10) | (s[23] >>> 22);
      b35 = (s[23] << 10) | (s[22] >>> 22);
      b16 = (s[33] << 13) | (s[32] >>> 19);
      b17 = (s[32] << 13) | (s[33] >>> 19);
      b48 = (s[42] << 2) | (s[43] >>> 30);
      b49 = (s[43] << 2) | (s[42] >>> 30);
      b40 = (s[5] << 30) | (s[4] >>> 2);
      b41 = (s[4] << 30) | (s[5] >>> 2);
      b22 = (s[14] << 6) | (s[15] >>> 26);
      b23 = (s[15] << 6) | (s[14] >>> 26);
      b4 = (s[25] << 11) | (s[24] >>> 21);
      b5 = (s[24] << 11) | (s[25] >>> 21);
      b36 = (s[34] << 15) | (s[35] >>> 17);
      b37 = (s[35] << 15) | (s[34] >>> 17);
      b18 = (s[45] << 29) | (s[44] >>> 3);
      b19 = (s[44] << 29) | (s[45] >>> 3);
      b10 = (s[6] << 28) | (s[7] >>> 4);
      b11 = (s[7] << 28) | (s[6] >>> 4);
      b42 = (s[17] << 23) | (s[16] >>> 9);
      b43 = (s[16] << 23) | (s[17] >>> 9);
      b24 = (s[26] << 25) | (s[27] >>> 7);
      b25 = (s[27] << 25) | (s[26] >>> 7);
      b6 = (s[36] << 21) | (s[37] >>> 11);
      b7 = (s[37] << 21) | (s[36] >>> 11);
      b38 = (s[47] << 24) | (s[46] >>> 8);
      b39 = (s[46] << 24) | (s[47] >>> 8);
      b30 = (s[8] << 27) | (s[9] >>> 5);
      b31 = (s[9] << 27) | (s[8] >>> 5);
      b12 = (s[18] << 20) | (s[19] >>> 12);
      b13 = (s[19] << 20) | (s[18] >>> 12);
      b44 = (s[29] << 7) | (s[28] >>> 25);
      b45 = (s[28] << 7) | (s[29] >>> 25);
      b26 = (s[38] << 8) | (s[39] >>> 24);
      b27 = (s[39] << 8) | (s[38] >>> 24);
      b8 = (s[48] << 14) | (s[49] >>> 18);
      b9 = (s[49] << 14) | (s[48] >>> 18);

      s[0] = b0 ^ (~b2 & b4);
      s[1] = b1 ^ (~b3 & b5);
      s[10] = b10 ^ (~b12 & b14);
      s[11] = b11 ^ (~b13 & b15);
      s[20] = b20 ^ (~b22 & b24);
      s[21] = b21 ^ (~b23 & b25);
      s[30] = b30 ^ (~b32 & b34);
      s[31] = b31 ^ (~b33 & b35);
      s[40] = b40 ^ (~b42 & b44);
      s[41] = b41 ^ (~b43 & b45);
      s[2] = b2 ^ (~b4 & b6);
      s[3] = b3 ^ (~b5 & b7);
      s[12] = b12 ^ (~b14 & b16);
      s[13] = b13 ^ (~b15 & b17);
      s[22] = b22 ^ (~b24 & b26);
      s[23] = b23 ^ (~b25 & b27);
      s[32] = b32 ^ (~b34 & b36);
      s[33] = b33 ^ (~b35 & b37);
      s[42] = b42 ^ (~b44 & b46);
      s[43] = b43 ^ (~b45 & b47);
      s[4] = b4 ^ (~b6 & b8);
      s[5] = b5 ^ (~b7 & b9);
      s[14] = b14 ^ (~b16 & b18);
      s[15] = b15 ^ (~b17 & b19);
      s[24] = b24 ^ (~b26 & b28);
      s[25] = b25 ^ (~b27 & b29);
      s[34] = b34 ^ (~b36 & b38);
      s[35] = b35 ^ (~b37 & b39);
      s[44] = b44 ^ (~b46 & b48);
      s[45] = b45 ^ (~b47 & b49);
      s[6] = b6 ^ (~b8 & b0);
      s[7] = b7 ^ (~b9 & b1);
      s[16] = b16 ^ (~b18 & b10);
      s[17] = b17 ^ (~b19 & b11);
      s[26] = b26 ^ (~b28 & b20);
      s[27] = b27 ^ (~b29 & b21);
      s[36] = b36 ^ (~b38 & b30);
      s[37] = b37 ^ (~b39 & b31);
      s[46] = b46 ^ (~b48 & b40);
      s[47] = b47 ^ (~b49 & b41);
      s[8] = b8 ^ (~b0 & b2);
      s[9] = b9 ^ (~b1 & b3);
      s[18] = b18 ^ (~b10 & b12);
      s[19] = b19 ^ (~b11 & b13);
      s[28] = b28 ^ (~b20 & b22);
      s[29] = b29 ^ (~b21 & b23);
      s[38] = b38 ^ (~b30 & b32);
      s[39] = b39 ^ (~b31 & b33);
      s[48] = b48 ^ (~b40 & b42);
      s[49] = b49 ^ (~b41 & b43);

      s[0] ^= RC[n];
      s[1] ^= RC[n + 1];
    }
  };

  if (COMMON_JS) {
    module.exports = methods;
  } else {
    for (i = 0; i < methodNames.length; ++i) {
      root[methodNames[i]] = methods[methodNames[i]];
    }
    if (AMD) {
      define(function () {
        return methods;
      });
    }
  }
})();

  const api = module.exports && Object.keys(module.exports).length ? module.exports : root;
  const fn = api.keccak256 || api.keccak_256;
  if (typeof fn !== "function") throw new Error("keccak256 missing from vendor");
  return fn;
})();

function keccak256(input) {
  let hex;
  if (typeof input === "string") {
    hex = keccak256Hex(input);
  } else {
    hex = keccak256Hex(Array.from(input instanceof Uint8Array ? input : new Uint8Array(input)));
  }
  return Uint8Array.from(hex.match(/.{2}/g).map((h) => parseInt(h, 16)));
}

function hexOf(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function namehashLabel(label, parentHex) {
  const labelHash = keccak256(label);
  const parent = Uint8Array.from(parentHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
  const buf = new Uint8Array(64);
  buf.set(parent, 0);
  buf.set(labelHash, 32);
  return keccak256(buf);
}

function candidateNode(personId) {
  return namehashLabel(`p${personId}`, ENS_PARENT_NODE);
}

function encodeTextCall(nodeBytes, key) {
  const keyBytes = new TextEncoder().encode(key);
  const data = new Uint8Array(4 + 32 + 32 + 32 + Math.ceil(keyBytes.length / 32) * 32);
  data.set(Uint8Array.from(TEXT_SELECTOR.match(/.{2}/g).map((h) => parseInt(h, 16))), 0);
  data.set(nodeBytes, 4);
  data[4 + 32 + 31] = 0x40;
  const lenOff = 4 + 64;
  const len = keyBytes.length;
  data[lenOff + 28] = (len >>> 24) & 0xff;
  data[lenOff + 29] = (len >>> 16) & 0xff;
  data[lenOff + 30] = (len >>> 8) & 0xff;
  data[lenOff + 31] = len & 0xff;
  data.set(keyBytes, lenOff + 32);
  return "0x" + hexOf(data);
}

function dnsEncode(name) {
  // DNS wire format: len-prefixed labels + root 0x00 — the hackathon
  // PermissionedResolver takes `bytes name`, not a namehash node.
  const parts = name.replace(/\.$/, "").split(".");
  const enc = new TextEncoder();
  const chunks = [];
  let total = 1;
  for (const p of parts) {
    const b = enc.encode(p);
    if (b.length > 63) throw new Error(`label too long: ${p}`);
    chunks.push(b);
    total += 1 + b.length;
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const b of chunks) {
    out[off++] = b.length;
    out.set(b, off);
    off += b.length;
  }
  return out;
}

function pad32(bytes) {
  const out = new Uint8Array(Math.ceil(bytes.length / 32) * 32);
  out.set(bytes);
  return out;
}

function encodeResolveCall(dnsBytes, innerHex) {
  // resolve(bytes name, bytes data): selector + two dynamic args.
  const inner = Uint8Array.from(
    innerHex.replace(/^0x/, "").match(/.{2}/g).map((h) => parseInt(h, 16))
  );
  const dnsPadded = pad32(dnsBytes);
  const innerPadded = pad32(inner);
  const data = new Uint8Array(4 + 32 * 2 + 32 + dnsPadded.length + 32 + innerPadded.length);
  data.set([0x90, 0x61, 0xb9, 0x23], 0); // RESOLVE_SELECTOR
  data[4 + 31] = 0x40; // offset of arg A
  // offset B is relative to args start (after selector): 0x40 + 32 + dnsPadded
  const offBVal = 0x40 + 32 + dnsPadded.length;
  data[4 + 32 + 28] = (offBVal >>> 24) & 0xff;
  data[4 + 32 + 29] = (offBVal >>> 16) & 0xff;
  data[4 + 32 + 30] = (offBVal >>> 8) & 0xff;
  data[4 + 32 + 31] = offBVal & 0xff;
  let p = 4 + 64;
  // arg A: len + data
  const la = dnsBytes.length;
  data[p + 28] = (la >>> 24) & 0xff;
  data[p + 29] = (la >>> 16) & 0xff;
  data[p + 30] = (la >>> 8) & 0xff;
  data[p + 31] = la & 0xff;
  data.set(dnsPadded, p + 32);
  p += 32 + dnsPadded.length;
  // arg B: len + data
  const lb = inner.length;
  data[p + 28] = (lb >>> 24) & 0xff;
  data[p + 29] = (lb >>> 16) & 0xff;
  data[p + 30] = (lb >>> 8) & 0xff;
  data[p + 31] = lb & 0xff;
  data.set(innerPadded, p + 32);
  return "0x" + hexOf(data);
}

function decodeAbiBytes(hex) {
  const raw = hex.replace(/^0x/, "");
  if (raw.length < 128) return "";
  const length = parseInt(raw.slice(64, 128), 16);
  if (!length) return "";
  return "0x" + raw.slice(128, 128 + length * 2);
}

function decodeAbiString(hex) {
  const raw = hex.replace(/^0x/, "");
  if (raw.length < 128) return "";
  const length = parseInt(raw.slice(64, 128), 16);
  if (!length) return "";
  const data = raw.slice(128, 128 + length * 2);
  if (data.length < length * 2) return "";
  const bytes = Uint8Array.from(data.match(/.{2}/g).map((h) => parseInt(h, 16)));
  return new TextDecoder().decode(bytes);
}

async function ethCallText(dnsName, nodeBytes, key) {
  const inner = encodeTextCall(nodeBytes, key);
  const data = encodeResolveCall(dnsEncode(dnsName), inner);
  const res = await fetch(SEPOLIA_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ to: ENS_RESOLVER, data }, "latest"],
    }),
  });
  const payload = await res.json();
  if (payload.error) throw new Error(payload.error.message || JSON.stringify(payload.error));
  return decodeAbiString(decodeAbiBytes(payload.result || "0x"));
}

async function handleEnsVerify(request, url) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsJson });
  }
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "GET ?id=5693 or ?ens=p5693.civicord.eth" }, null, 2), {
      status: 405,
      headers: { "content-type": "application/json; charset=utf-8", ...corsJson },
    });
  }
  const ensParam = url.searchParams.get("ens");
  const idParam = url.searchParams.get("id");
  let personId = idParam;
  let ens = ensParam;
  if (!ens && personId) ens = `p${personId}.${ENS_PARENT}`;
  if (ens && !personId) {
    const m = /^p(\d+)\.civicord\.eth$/i.exec(ens);
    if (m) personId = m[1];
  }
  if (!personId || !/^\d+$/.test(personId)) {
    return new Response(
      JSON.stringify(
        {
          error: "pass ?id=<democracy-club-person-id> or ?ens=p{id}.civicord.eth",
          resolver: ENS_RESOLVER,
          network: "sepolia",
        },
        null,
        2
      ),
      {
        status: 400,
        headers: { "content-type": "application/json; charset=utf-8", ...corsJson },
      }
    );
  }
  const keysParam = url.searchParams.get("keys");
  const keys = keysParam
    ? keysParam.split(",").map((k) => k.trim()).filter(Boolean)
    : DEFAULT_TEXT_KEYS;
  const dnsName = `p${personId}.${ENS_PARENT}`;
  const nodeBytes = candidateNode(personId);
  const node = "0x" + hexOf(nodeBytes);
  const texts = {};
  for (const key of keys) {
    try {
      const value = await ethCallText(dnsName, nodeBytes, key);
      texts[key] = value || null;
    } catch (err) {
      texts[key] = { error: String(err?.message || err) };
    }
  }
  return new Response(
    JSON.stringify(
      {
        network: "sepolia",
        ens: ens || `p${personId}.${ENS_PARENT}`,
        personId,
        node,
        resolver: ENS_RESOLVER,
        source: "eth_call resolve(bytes,bytes) → text(bytes32,string)",
        texts,
        etherscan: `https://sepolia.etherscan.io/address/${ENS_RESOLVER}#readContract`,
      },
      null,
      2
    ),
    {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        ...corsJson,
      },
    }
  );
}

// Correction requests stay a queue — never an edit of audit JSON or ENS text
// records. Acceptance rules live in ./corrections-rules.mjs, shared with the
// dev server plugin (src/lib/corrections.mjs) and the browser form.
const CORRECTION_KV_KEY = "correction-queue-v1";
const correctionQueue = []; // in-memory fallback while no KV binding exists

function correctionJson(payload, status = 200) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...corsJson,
    },
  });
}

async function readCorrectionQueue(env) {
  if (env && env.CORRECTIONS_KV) {
    const raw = await env.CORRECTIONS_KV.get(CORRECTION_KV_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return correctionQueue.slice();
}

async function writeCorrectionQueue(env, queue) {
  if (env && env.CORRECTIONS_KV) {
    await env.CORRECTIONS_KV.put(CORRECTION_KV_KEY, JSON.stringify(queue));
    return;
  }
  correctionQueue.length = 0;
  correctionQueue.push(...queue);
}

async function handleCorrections(request, url, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsJson });
  if (request.method === "GET") {
    const personId = (url.searchParams.get("personId") || "").trim();
    if (url.searchParams.get("all") === "1") {
      const all = (await readCorrectionQueue(env)).map(publicCorrection);
      return correctionJson({ requests: all, stored: "queue", effect: "request", note: QUEUE_NOTE });
    }
    if (!/^\d{1,12}$/.test(personId)) {
      return correctionJson({ error: "personId_required", note: QUEUE_NOTE }, 400);
    }
    const queue = await readCorrectionQueue(env);
    const requests = queue.filter((row) => row.personId === personId).map(publicCorrection);
    return correctionJson({ requests, stored: "queue", effect: "request", note: QUEUE_NOTE });
  }
  if (request.method !== "POST") {
    return correctionJson({ error: "method_not_allowed", note: QUEUE_NOTE }, 405);
  }
  const raw = await request.text();
  const contentType = request.headers.get("content-type") || "";
  const parsed = parseCorrectionBody(raw, contentType);
  if (!parsed.ok) {
    return correctionJson({ error: parsed.error, note: QUEUE_NOTE }, 400);
  }
  const isClaim = String(parsed.value?.kind ?? "") === "claim";
  const validated = isClaim ? validateClaim(parsed.value) : validateCorrection(parsed.value);
  if (!validated.ok) {
    return correctionJson({ error: "invalid", fields: validated.errors, note: QUEUE_NOTE }, 400);
  }
  const requestRow = isClaim
    ? buildQueuedClaim(validated.value)
    : buildQueuedRequest(validated.value);
  const queue = appendRequest(await readCorrectionQueue(env), requestRow);
  await writeCorrectionQueue(env, queue);
  return correctionJson({ ...publicCorrection(requestRow), note: QUEUE_NOTE }, 201);
}

// Decisions are maintainer-only writes and a public read — sunlight is the
// abuse control. REVIEW_TOKEN (Pages secret) gates the write; when unset the
// endpoint says so rather than running open.
const DECISIONS_KV_KEY = "corrections-decisions-v1";
const decisionLog = []; // in-memory fallback while no KV binding exists

async function readDecisionLog(env) {
  if (env && env.CORRECTIONS_KV) {
    const raw = await env.CORRECTIONS_KV.get(DECISIONS_KV_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return decisionLog.slice();
}

async function writeDecisionLog(env, list) {
  if (env && env.CORRECTIONS_KV) {
    await env.CORRECTIONS_KV.put(DECISIONS_KV_KEY, JSON.stringify(list));
    return;
  }
  decisionLog.length = 0;
  decisionLog.push(...list);
}

function reviewAuthorized(request, env) {
  const token = env && env.REVIEW_TOKEN ? String(env.REVIEW_TOKEN) : "";
  if (!token) return { ok: false, status: 501, error: "review_not_configured" };
  if ((request.headers.get("authorization") || "") !== `Bearer ${token}`) {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  return { ok: true };
}

async function handleDecide(request, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsJson });
  if (request.method !== "POST") {
    return correctionJson({ error: "method_not_allowed", note: DECISION_NOTE }, 405);
  }
  const auth = reviewAuthorized(request, env);
  if (!auth.ok) return correctionJson({ error: auth.error, note: DECISION_NOTE }, auth.status);
  const parsed = parseCorrectionBody(await request.text(), request.headers.get("content-type") || "");
  if (!parsed.ok) return correctionJson({ error: parsed.error, note: DECISION_NOTE }, 400);
  const validated = validateDecision(parsed.value);
  if (!validated.ok) {
    return correctionJson({ error: "invalid", fields: validated.errors, note: DECISION_NOTE }, 400);
  }
  const queue = await readCorrectionQueue(env);
  const row = queue.find((r) => r.id === validated.value.id);
  if (!row) return correctionJson({ error: "not_found", note: DECISION_NOTE }, 404);
  if (row.status && row.status !== "queued") {
    return correctionJson({ error: "already_decided", status: row.status, note: DECISION_NOTE }, 409);
  }
  markDecided(row, validated.value);
  await writeCorrectionQueue(env, queue);
  const decision = buildDecision(row, validated.value);
  await writeDecisionLog(env, appendRequest(await readDecisionLog(env), decision));
  return correctionJson({ ...decision, note: DECISION_NOTE }, 200);
}

async function handleDecisions(request, url, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsJson });
  if (request.method !== "GET") {
    return correctionJson({ error: "method_not_allowed", note: DECISION_NOTE }, 405);
  }
  const personId = (url.searchParams.get("personId") || "").trim();
  if (personId && !/^\d{1,12}$/.test(personId)) {
    return correctionJson({ error: "personId_invalid", note: DECISION_NOTE }, 400);
  }
  const log = await readDecisionLog(env);
  const rows = personId ? log.filter((d) => d.personId === personId) : log;
  const decisions = rows.slice().reverse();
  return correctionJson({ decisions, effect: "review-log", note: DECISION_NOTE });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let pathname = url.pathname;

    // Steward auth — WorkOS AuthKit OAuth flow (see auth-workos.mjs).
    if (pathname === "/api/auth/login" || pathname === "/api/auth/login/") {
      return handleAuthLogin(request, env, url);
    }
    if (pathname === "/api/auth/callback" || pathname === "/api/auth/callback/") {
      return handleAuthCallback(request, env, url);
    }
    if (pathname === "/api/auth/token" || pathname === "/api/auth/token/") {
      return handleAuthToken(request, env);
    }
    if (pathname === "/api/auth/session" || pathname === "/api/auth/session/") {
      return handleAuthSession(request, env);
    }
    if (pathname === "/api/auth/logout" || pathname === "/api/auth/logout/") {
      return handleAuthLogout(request, env);
    }

    if (pathname === "/api/corrections/decide" || pathname === "/api/corrections/decide/") {
      return handleDecide(request, env);
    }
    if (pathname === "/api/corrections/decisions" || pathname === "/api/corrections/decisions/") {
      return handleDecisions(request, url, env);
    }
    if (pathname === "/api/corrections" || pathname === "/api/corrections/") {
      return handleCorrections(request, url, env);
    }

    // Live Sepolia resolver text() — free eth_call verify for candidate pages.
    if (pathname === "/api/ens" || pathname === "/api/ens/") {
      return handleEnsVerify(request, url);
    }

    // Live GraphQL proxy — free, same-origin, for agents/curl/Bazantic upstream.
    if (pathname === "/api/graph" || pathname === "/api/graph/") {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsJson });
      }
      if (request.method === "GET") {
        return new Response(
          JSON.stringify(
            {
              endpoint: SUBGRAPH_STUDIO,
              usage: "POST application/json { query, variables? }",
              docs: "https://github.com/sneldao/civicord/blob/main/skills/civicord-graph/SKILL.md",
            },
            null,
            2
          ),
          {
            status: 200,
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "public, max-age=300",
              ...corsJson,
            },
          }
        );
      }
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ error: "POST a GraphQL body" }, null, 2), {
          status: 405,
          headers: { "content-type": "application/json; charset=utf-8", ...corsJson },
        });
      }
      try {
        const upstream = await fetch(SUBGRAPH_STUDIO, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: await request.text(),
        });
        const text = await upstream.text();
        return new Response(text, {
          status: upstream.status,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
            ...corsJson,
          },
        });
      } catch (err) {
        return new Response(
          JSON.stringify(
            { error: "subgraph upstream failed", detail: String(err?.message || err) },
            null,
            2
          ),
          {
            status: 502,
            headers: { "content-type": "application/json; charset=utf-8", ...corsJson },
          }
        );
      }
    }

    if (pathname.startsWith("/data/")) {
      const key = pathname.slice("/data/".length);
      const object = await env.DATA.get(key);
      if (!object) return new Response("Not found", { status: 404 });
      const headers = {
        "content-type": object.httpMetadata?.contentType || "application/json",
        "cache-control": "public, max-age=300",
      };
      return new Response(object.body, { headers });
    }

    // Gateway alias: extensionless -> .json (Bazantic defines routes without .json,
    // Astro builds ...json.ts -> ...json files). Keep .json direct hits as-is.
    let rewritten = null;
    if (pathname === "/api/constituencies" || pathname === "/api/constituencies/") {
      rewritten = "/api/constituencies.json";
    } else if (pathname.startsWith("/api/constituencies/")) {
      if (!pathname.endsWith(".json") && !pathname.endsWith(".svg") && pathname.split("/").length === 4) {
        rewritten = pathname + ".json";
      } else if (pathname.endsWith("/") && pathname.split("/").filter(Boolean).length === 3) {
        rewritten = pathname.replace(/\/$/, "") + ".json";
      }
    } else if (pathname === "/api/summary" || pathname === "/api/summary/") {
      rewritten = "/api/summary.json";
    } else if (pathname.startsWith("/api/candidates/") && !pathname.endsWith(".json") && pathname.split("/").length === 4) {
      rewritten = pathname + ".json";
    }

    if (rewritten) {
      const newUrl = new URL(request.url);
      newUrl.pathname = rewritten;
      newUrl.search = url.search;
      const needsFilter =
        (rewritten === "/api/constituencies.json" || rewritten === "/api/constituencies") &&
        (url.searchParams.has("country") || url.searchParams.has("region") || url.searchParams.has("limit"));
      if (needsFilter) {
        const baseRes = await env.ASSETS.fetch(new Request(newUrl.toString(), request));
        if (baseRes.ok) {
          try {
            const list = await baseRes.json();
            let out = Array.isArray(list) ? list : [];
            const country = url.searchParams.get("country");
            const region = url.searchParams.get("region");
            const limitRaw = url.searchParams.get("limit");
            if (country) out = out.filter((c) => (c.country ?? "").toLowerCase() === country.toLowerCase());
            if (region) out = out.filter((c) => (c.region ?? "").toLowerCase() === region.toLowerCase());
            const limit = limitRaw ? Math.min(650, Math.max(1, Number(limitRaw) || 650)) : 650;
            if (out.length > limit) out = out.slice(0, limit);
            return new Response(JSON.stringify(out, null, 2), {
              headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "public, max-age=300",
                "access-control-allow-origin": "*",
              },
            });
          } catch (_) {
            return baseRes;
          }
        }
        if (baseRes.status !== 404) return baseRes;
      } else {
        const newRequest = new Request(newUrl.toString(), request);
        const res = await env.ASSETS.fetch(newRequest);
        if ((res.headers.get("content-type") || "").includes("text/html") && pathname.startsWith("/api/")) {
          return new Response(JSON.stringify({ error: "not found", path: pathname }, null, 2), {
            status: 404,
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "public, max-age=60",
              "access-control-allow-origin": "*",
            },
          });
        }
        if (res.status !== 404) return res;
      }
    }

    const res = await env.ASSETS.fetch(request);
    if (pathname.startsWith("/api/") && (res.headers.get("content-type") || "").includes("text/html")) {
      return new Response(JSON.stringify({ error: "not found", path: pathname }, null, 2), {
        status: 404,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "public, max-age=60",
          "access-control-allow-origin": "*",
        },
      });
    }
    return res;
  },
};
