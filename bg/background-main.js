/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/background.js（+ src/domain/download/**、src/app/background/**）
 *    构建：node build/build.mjs
 *    版本：4.31.16
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundleBackground = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // vendor/jsQR.js
  var require_jsQR = __commonJS({
    "vendor/jsQR.js"(exports, module) {
      (function webpackUniversalModuleDefinition(root, factory) {
        if (typeof exports === "object" && typeof module === "object")
          module.exports = factory();
        else if (typeof define === "function" && define.amd)
          define([], factory);
        else if (typeof exports === "object")
          exports["jsQR"] = factory();
        else
          root["jsQR"] = factory();
      })(typeof self !== "undefined" ? self : exports, function() {
        return (
          /******/
          (function(modules) {
            var installedModules = {};
            function __webpack_require__(moduleId) {
              if (installedModules[moduleId]) {
                return installedModules[moduleId].exports;
              }
              var module2 = installedModules[moduleId] = {
                /******/
                i: moduleId,
                /******/
                l: false,
                /******/
                exports: {}
                /******/
              };
              modules[moduleId].call(module2.exports, module2, module2.exports, __webpack_require__);
              module2.l = true;
              return module2.exports;
            }
            __webpack_require__.m = modules;
            __webpack_require__.c = installedModules;
            __webpack_require__.d = function(exports2, name, getter) {
              if (!__webpack_require__.o(exports2, name)) {
                Object.defineProperty(exports2, name, {
                  /******/
                  configurable: false,
                  /******/
                  enumerable: true,
                  /******/
                  get: getter
                  /******/
                });
              }
            };
            __webpack_require__.n = function(module2) {
              var getter = module2 && module2.__esModule ? (
                /******/
                function getDefault() {
                  return module2["default"];
                }
              ) : (
                /******/
                function getModuleExports() {
                  return module2;
                }
              );
              __webpack_require__.d(getter, "a", getter);
              return getter;
            };
            __webpack_require__.o = function(object, property) {
              return Object.prototype.hasOwnProperty.call(object, property);
            };
            __webpack_require__.p = "";
            return __webpack_require__(__webpack_require__.s = 3);
          })([
            /* 0 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitMatrix = (
                /** @class */
                (function() {
                  function BitMatrix2(data, width) {
                    this.width = width;
                    this.height = data.length / width;
                    this.data = data;
                  }
                  BitMatrix2.createEmpty = function(width, height) {
                    return new BitMatrix2(new Uint8ClampedArray(width * height), width);
                  };
                  BitMatrix2.prototype.get = function(x, y) {
                    if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
                      return false;
                    }
                    return !!this.data[y * this.width + x];
                  };
                  BitMatrix2.prototype.set = function(x, y, v) {
                    this.data[y * this.width + x] = v ? 1 : 0;
                  };
                  BitMatrix2.prototype.setRegion = function(left, top, width, height, v) {
                    for (var y = top; y < top + height; y++) {
                      for (var x = left; x < left + width; x++) {
                        this.set(x, y, !!v);
                      }
                    }
                  };
                  return BitMatrix2;
                })()
              );
              exports2.BitMatrix = BitMatrix;
            }),
            /* 1 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var GenericGFPoly_1 = __webpack_require__(2);
              function addOrSubtractGF(a, b) {
                return a ^ b;
              }
              exports2.addOrSubtractGF = addOrSubtractGF;
              var GenericGF = (
                /** @class */
                (function() {
                  function GenericGF2(primitive, size, genBase) {
                    this.primitive = primitive;
                    this.size = size;
                    this.generatorBase = genBase;
                    this.expTable = new Array(this.size);
                    this.logTable = new Array(this.size);
                    var x = 1;
                    for (var i = 0; i < this.size; i++) {
                      this.expTable[i] = x;
                      x = x * 2;
                      if (x >= this.size) {
                        x = (x ^ this.primitive) & this.size - 1;
                      }
                    }
                    for (var i = 0; i < this.size - 1; i++) {
                      this.logTable[this.expTable[i]] = i;
                    }
                    this.zero = new GenericGFPoly_1.default(this, Uint8ClampedArray.from([0]));
                    this.one = new GenericGFPoly_1.default(this, Uint8ClampedArray.from([1]));
                  }
                  GenericGF2.prototype.multiply = function(a, b) {
                    if (a === 0 || b === 0) {
                      return 0;
                    }
                    return this.expTable[(this.logTable[a] + this.logTable[b]) % (this.size - 1)];
                  };
                  GenericGF2.prototype.inverse = function(a) {
                    if (a === 0) {
                      throw new Error("Can't invert 0");
                    }
                    return this.expTable[this.size - this.logTable[a] - 1];
                  };
                  GenericGF2.prototype.buildMonomial = function(degree, coefficient) {
                    if (degree < 0) {
                      throw new Error("Invalid monomial degree less than 0");
                    }
                    if (coefficient === 0) {
                      return this.zero;
                    }
                    var coefficients = new Uint8ClampedArray(degree + 1);
                    coefficients[0] = coefficient;
                    return new GenericGFPoly_1.default(this, coefficients);
                  };
                  GenericGF2.prototype.log = function(a) {
                    if (a === 0) {
                      throw new Error("Can't take log(0)");
                    }
                    return this.logTable[a];
                  };
                  GenericGF2.prototype.exp = function(a) {
                    return this.expTable[a];
                  };
                  return GenericGF2;
                })()
              );
              exports2.default = GenericGF;
            }),
            /* 2 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var GenericGF_1 = __webpack_require__(1);
              var GenericGFPoly = (
                /** @class */
                (function() {
                  function GenericGFPoly2(field, coefficients) {
                    if (coefficients.length === 0) {
                      throw new Error("No coefficients.");
                    }
                    this.field = field;
                    var coefficientsLength = coefficients.length;
                    if (coefficientsLength > 1 && coefficients[0] === 0) {
                      var firstNonZero = 1;
                      while (firstNonZero < coefficientsLength && coefficients[firstNonZero] === 0) {
                        firstNonZero++;
                      }
                      if (firstNonZero === coefficientsLength) {
                        this.coefficients = field.zero.coefficients;
                      } else {
                        this.coefficients = new Uint8ClampedArray(coefficientsLength - firstNonZero);
                        for (var i = 0; i < this.coefficients.length; i++) {
                          this.coefficients[i] = coefficients[firstNonZero + i];
                        }
                      }
                    } else {
                      this.coefficients = coefficients;
                    }
                  }
                  GenericGFPoly2.prototype.degree = function() {
                    return this.coefficients.length - 1;
                  };
                  GenericGFPoly2.prototype.isZero = function() {
                    return this.coefficients[0] === 0;
                  };
                  GenericGFPoly2.prototype.getCoefficient = function(degree) {
                    return this.coefficients[this.coefficients.length - 1 - degree];
                  };
                  GenericGFPoly2.prototype.addOrSubtract = function(other) {
                    var _a;
                    if (this.isZero()) {
                      return other;
                    }
                    if (other.isZero()) {
                      return this;
                    }
                    var smallerCoefficients = this.coefficients;
                    var largerCoefficients = other.coefficients;
                    if (smallerCoefficients.length > largerCoefficients.length) {
                      _a = [largerCoefficients, smallerCoefficients], smallerCoefficients = _a[0], largerCoefficients = _a[1];
                    }
                    var sumDiff = new Uint8ClampedArray(largerCoefficients.length);
                    var lengthDiff = largerCoefficients.length - smallerCoefficients.length;
                    for (var i = 0; i < lengthDiff; i++) {
                      sumDiff[i] = largerCoefficients[i];
                    }
                    for (var i = lengthDiff; i < largerCoefficients.length; i++) {
                      sumDiff[i] = GenericGF_1.addOrSubtractGF(smallerCoefficients[i - lengthDiff], largerCoefficients[i]);
                    }
                    return new GenericGFPoly2(this.field, sumDiff);
                  };
                  GenericGFPoly2.prototype.multiply = function(scalar) {
                    if (scalar === 0) {
                      return this.field.zero;
                    }
                    if (scalar === 1) {
                      return this;
                    }
                    var size = this.coefficients.length;
                    var product = new Uint8ClampedArray(size);
                    for (var i = 0; i < size; i++) {
                      product[i] = this.field.multiply(this.coefficients[i], scalar);
                    }
                    return new GenericGFPoly2(this.field, product);
                  };
                  GenericGFPoly2.prototype.multiplyPoly = function(other) {
                    if (this.isZero() || other.isZero()) {
                      return this.field.zero;
                    }
                    var aCoefficients = this.coefficients;
                    var aLength = aCoefficients.length;
                    var bCoefficients = other.coefficients;
                    var bLength = bCoefficients.length;
                    var product = new Uint8ClampedArray(aLength + bLength - 1);
                    for (var i = 0; i < aLength; i++) {
                      var aCoeff = aCoefficients[i];
                      for (var j = 0; j < bLength; j++) {
                        product[i + j] = GenericGF_1.addOrSubtractGF(product[i + j], this.field.multiply(aCoeff, bCoefficients[j]));
                      }
                    }
                    return new GenericGFPoly2(this.field, product);
                  };
                  GenericGFPoly2.prototype.multiplyByMonomial = function(degree, coefficient) {
                    if (degree < 0) {
                      throw new Error("Invalid degree less than 0");
                    }
                    if (coefficient === 0) {
                      return this.field.zero;
                    }
                    var size = this.coefficients.length;
                    var product = new Uint8ClampedArray(size + degree);
                    for (var i = 0; i < size; i++) {
                      product[i] = this.field.multiply(this.coefficients[i], coefficient);
                    }
                    return new GenericGFPoly2(this.field, product);
                  };
                  GenericGFPoly2.prototype.evaluateAt = function(a) {
                    var result = 0;
                    if (a === 0) {
                      return this.getCoefficient(0);
                    }
                    var size = this.coefficients.length;
                    if (a === 1) {
                      this.coefficients.forEach(function(coefficient) {
                        result = GenericGF_1.addOrSubtractGF(result, coefficient);
                      });
                      return result;
                    }
                    result = this.coefficients[0];
                    for (var i = 1; i < size; i++) {
                      result = GenericGF_1.addOrSubtractGF(this.field.multiply(a, result), this.coefficients[i]);
                    }
                    return result;
                  };
                  return GenericGFPoly2;
                })()
              );
              exports2.default = GenericGFPoly;
            }),
            /* 3 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var binarizer_1 = __webpack_require__(4);
              var decoder_1 = __webpack_require__(5);
              var extractor_1 = __webpack_require__(11);
              var locator_1 = __webpack_require__(12);
              function scan(matrix) {
                var locations = locator_1.locate(matrix);
                if (!locations) {
                  return null;
                }
                for (var _i = 0, locations_1 = locations; _i < locations_1.length; _i++) {
                  var location_1 = locations_1[_i];
                  var extracted = extractor_1.extract(matrix, location_1);
                  var decoded = decoder_1.decode(extracted.matrix);
                  if (decoded) {
                    return {
                      binaryData: decoded.bytes,
                      data: decoded.text,
                      chunks: decoded.chunks,
                      version: decoded.version,
                      location: {
                        topRightCorner: extracted.mappingFunction(location_1.dimension, 0),
                        topLeftCorner: extracted.mappingFunction(0, 0),
                        bottomRightCorner: extracted.mappingFunction(location_1.dimension, location_1.dimension),
                        bottomLeftCorner: extracted.mappingFunction(0, location_1.dimension),
                        topRightFinderPattern: location_1.topRight,
                        topLeftFinderPattern: location_1.topLeft,
                        bottomLeftFinderPattern: location_1.bottomLeft,
                        bottomRightAlignmentPattern: location_1.alignmentPattern
                      }
                    };
                  }
                }
                return null;
              }
              var defaultOptions = {
                inversionAttempts: "attemptBoth"
              };
              function jsQR2(data, width, height, providedOptions) {
                if (providedOptions === void 0) {
                  providedOptions = {};
                }
                var options = defaultOptions;
                Object.keys(options || {}).forEach(function(opt) {
                  options[opt] = providedOptions[opt] || options[opt];
                });
                var shouldInvert = options.inversionAttempts === "attemptBoth" || options.inversionAttempts === "invertFirst";
                var tryInvertedFirst = options.inversionAttempts === "onlyInvert" || options.inversionAttempts === "invertFirst";
                var _a = binarizer_1.binarize(data, width, height, shouldInvert), binarized = _a.binarized, inverted = _a.inverted;
                var result = scan(tryInvertedFirst ? inverted : binarized);
                if (!result && (options.inversionAttempts === "attemptBoth" || options.inversionAttempts === "invertFirst")) {
                  result = scan(tryInvertedFirst ? binarized : inverted);
                }
                return result;
              }
              jsQR2.default = jsQR2;
              exports2.default = jsQR2;
            }),
            /* 4 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitMatrix_1 = __webpack_require__(0);
              var REGION_SIZE = 8;
              var MIN_DYNAMIC_RANGE = 24;
              function numBetween(value, min, max) {
                return value < min ? min : value > max ? max : value;
              }
              var Matrix = (
                /** @class */
                (function() {
                  function Matrix2(width, height) {
                    this.width = width;
                    this.data = new Uint8ClampedArray(width * height);
                  }
                  Matrix2.prototype.get = function(x, y) {
                    return this.data[y * this.width + x];
                  };
                  Matrix2.prototype.set = function(x, y, value) {
                    this.data[y * this.width + x] = value;
                  };
                  return Matrix2;
                })()
              );
              function binarize(data, width, height, returnInverted) {
                if (data.length !== width * height * 4) {
                  throw new Error("Malformed data passed to binarizer.");
                }
                var greyscalePixels = new Matrix(width, height);
                for (var x = 0; x < width; x++) {
                  for (var y = 0; y < height; y++) {
                    var r = data[(y * width + x) * 4 + 0];
                    var g = data[(y * width + x) * 4 + 1];
                    var b = data[(y * width + x) * 4 + 2];
                    greyscalePixels.set(x, y, 0.2126 * r + 0.7152 * g + 0.0722 * b);
                  }
                }
                var horizontalRegionCount = Math.ceil(width / REGION_SIZE);
                var verticalRegionCount = Math.ceil(height / REGION_SIZE);
                var blackPoints = new Matrix(horizontalRegionCount, verticalRegionCount);
                for (var verticalRegion = 0; verticalRegion < verticalRegionCount; verticalRegion++) {
                  for (var hortizontalRegion = 0; hortizontalRegion < horizontalRegionCount; hortizontalRegion++) {
                    var sum = 0;
                    var min = Infinity;
                    var max = 0;
                    for (var y = 0; y < REGION_SIZE; y++) {
                      for (var x = 0; x < REGION_SIZE; x++) {
                        var pixelLumosity = greyscalePixels.get(hortizontalRegion * REGION_SIZE + x, verticalRegion * REGION_SIZE + y);
                        sum += pixelLumosity;
                        min = Math.min(min, pixelLumosity);
                        max = Math.max(max, pixelLumosity);
                      }
                    }
                    var average = sum / Math.pow(REGION_SIZE, 2);
                    if (max - min <= MIN_DYNAMIC_RANGE) {
                      average = min / 2;
                      if (verticalRegion > 0 && hortizontalRegion > 0) {
                        var averageNeighborBlackPoint = (blackPoints.get(hortizontalRegion, verticalRegion - 1) + 2 * blackPoints.get(hortizontalRegion - 1, verticalRegion) + blackPoints.get(hortizontalRegion - 1, verticalRegion - 1)) / 4;
                        if (min < averageNeighborBlackPoint) {
                          average = averageNeighborBlackPoint;
                        }
                      }
                    }
                    blackPoints.set(hortizontalRegion, verticalRegion, average);
                  }
                }
                var binarized = BitMatrix_1.BitMatrix.createEmpty(width, height);
                var inverted = null;
                if (returnInverted) {
                  inverted = BitMatrix_1.BitMatrix.createEmpty(width, height);
                }
                for (var verticalRegion = 0; verticalRegion < verticalRegionCount; verticalRegion++) {
                  for (var hortizontalRegion = 0; hortizontalRegion < horizontalRegionCount; hortizontalRegion++) {
                    var left = numBetween(hortizontalRegion, 2, horizontalRegionCount - 3);
                    var top_1 = numBetween(verticalRegion, 2, verticalRegionCount - 3);
                    var sum = 0;
                    for (var xRegion = -2; xRegion <= 2; xRegion++) {
                      for (var yRegion = -2; yRegion <= 2; yRegion++) {
                        sum += blackPoints.get(left + xRegion, top_1 + yRegion);
                      }
                    }
                    var threshold = sum / 25;
                    for (var xRegion = 0; xRegion < REGION_SIZE; xRegion++) {
                      for (var yRegion = 0; yRegion < REGION_SIZE; yRegion++) {
                        var x = hortizontalRegion * REGION_SIZE + xRegion;
                        var y = verticalRegion * REGION_SIZE + yRegion;
                        var lum = greyscalePixels.get(x, y);
                        binarized.set(x, y, lum <= threshold);
                        if (returnInverted) {
                          inverted.set(x, y, !(lum <= threshold));
                        }
                      }
                    }
                  }
                }
                if (returnInverted) {
                  return { binarized, inverted };
                }
                return { binarized };
              }
              exports2.binarize = binarize;
            }),
            /* 5 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitMatrix_1 = __webpack_require__(0);
              var decodeData_1 = __webpack_require__(6);
              var reedsolomon_1 = __webpack_require__(9);
              var version_1 = __webpack_require__(10);
              function numBitsDiffering(x, y) {
                var z = x ^ y;
                var bitCount = 0;
                while (z) {
                  bitCount++;
                  z &= z - 1;
                }
                return bitCount;
              }
              function pushBit(bit, byte) {
                return byte << 1 | bit;
              }
              var FORMAT_INFO_TABLE = [
                { bits: 21522, formatInfo: { errorCorrectionLevel: 1, dataMask: 0 } },
                { bits: 20773, formatInfo: { errorCorrectionLevel: 1, dataMask: 1 } },
                { bits: 24188, formatInfo: { errorCorrectionLevel: 1, dataMask: 2 } },
                { bits: 23371, formatInfo: { errorCorrectionLevel: 1, dataMask: 3 } },
                { bits: 17913, formatInfo: { errorCorrectionLevel: 1, dataMask: 4 } },
                { bits: 16590, formatInfo: { errorCorrectionLevel: 1, dataMask: 5 } },
                { bits: 20375, formatInfo: { errorCorrectionLevel: 1, dataMask: 6 } },
                { bits: 19104, formatInfo: { errorCorrectionLevel: 1, dataMask: 7 } },
                { bits: 30660, formatInfo: { errorCorrectionLevel: 0, dataMask: 0 } },
                { bits: 29427, formatInfo: { errorCorrectionLevel: 0, dataMask: 1 } },
                { bits: 32170, formatInfo: { errorCorrectionLevel: 0, dataMask: 2 } },
                { bits: 30877, formatInfo: { errorCorrectionLevel: 0, dataMask: 3 } },
                { bits: 26159, formatInfo: { errorCorrectionLevel: 0, dataMask: 4 } },
                { bits: 25368, formatInfo: { errorCorrectionLevel: 0, dataMask: 5 } },
                { bits: 27713, formatInfo: { errorCorrectionLevel: 0, dataMask: 6 } },
                { bits: 26998, formatInfo: { errorCorrectionLevel: 0, dataMask: 7 } },
                { bits: 5769, formatInfo: { errorCorrectionLevel: 3, dataMask: 0 } },
                { bits: 5054, formatInfo: { errorCorrectionLevel: 3, dataMask: 1 } },
                { bits: 7399, formatInfo: { errorCorrectionLevel: 3, dataMask: 2 } },
                { bits: 6608, formatInfo: { errorCorrectionLevel: 3, dataMask: 3 } },
                { bits: 1890, formatInfo: { errorCorrectionLevel: 3, dataMask: 4 } },
                { bits: 597, formatInfo: { errorCorrectionLevel: 3, dataMask: 5 } },
                { bits: 3340, formatInfo: { errorCorrectionLevel: 3, dataMask: 6 } },
                { bits: 2107, formatInfo: { errorCorrectionLevel: 3, dataMask: 7 } },
                { bits: 13663, formatInfo: { errorCorrectionLevel: 2, dataMask: 0 } },
                { bits: 12392, formatInfo: { errorCorrectionLevel: 2, dataMask: 1 } },
                { bits: 16177, formatInfo: { errorCorrectionLevel: 2, dataMask: 2 } },
                { bits: 14854, formatInfo: { errorCorrectionLevel: 2, dataMask: 3 } },
                { bits: 9396, formatInfo: { errorCorrectionLevel: 2, dataMask: 4 } },
                { bits: 8579, formatInfo: { errorCorrectionLevel: 2, dataMask: 5 } },
                { bits: 11994, formatInfo: { errorCorrectionLevel: 2, dataMask: 6 } },
                { bits: 11245, formatInfo: { errorCorrectionLevel: 2, dataMask: 7 } }
              ];
              var DATA_MASKS = [
                function(p) {
                  return (p.y + p.x) % 2 === 0;
                },
                function(p) {
                  return p.y % 2 === 0;
                },
                function(p) {
                  return p.x % 3 === 0;
                },
                function(p) {
                  return (p.y + p.x) % 3 === 0;
                },
                function(p) {
                  return (Math.floor(p.y / 2) + Math.floor(p.x / 3)) % 2 === 0;
                },
                function(p) {
                  return p.x * p.y % 2 + p.x * p.y % 3 === 0;
                },
                function(p) {
                  return (p.y * p.x % 2 + p.y * p.x % 3) % 2 === 0;
                },
                function(p) {
                  return ((p.y + p.x) % 2 + p.y * p.x % 3) % 2 === 0;
                }
              ];
              function buildFunctionPatternMask(version) {
                var dimension = 17 + 4 * version.versionNumber;
                var matrix = BitMatrix_1.BitMatrix.createEmpty(dimension, dimension);
                matrix.setRegion(0, 0, 9, 9, true);
                matrix.setRegion(dimension - 8, 0, 8, 9, true);
                matrix.setRegion(0, dimension - 8, 9, 8, true);
                for (var _i = 0, _a = version.alignmentPatternCenters; _i < _a.length; _i++) {
                  var x = _a[_i];
                  for (var _b = 0, _c = version.alignmentPatternCenters; _b < _c.length; _b++) {
                    var y = _c[_b];
                    if (!(x === 6 && y === 6 || x === 6 && y === dimension - 7 || x === dimension - 7 && y === 6)) {
                      matrix.setRegion(x - 2, y - 2, 5, 5, true);
                    }
                  }
                }
                matrix.setRegion(6, 9, 1, dimension - 17, true);
                matrix.setRegion(9, 6, dimension - 17, 1, true);
                if (version.versionNumber > 6) {
                  matrix.setRegion(dimension - 11, 0, 3, 6, true);
                  matrix.setRegion(0, dimension - 11, 6, 3, true);
                }
                return matrix;
              }
              function readCodewords(matrix, version, formatInfo) {
                var dataMask = DATA_MASKS[formatInfo.dataMask];
                var dimension = matrix.height;
                var functionPatternMask = buildFunctionPatternMask(version);
                var codewords = [];
                var currentByte = 0;
                var bitsRead = 0;
                var readingUp = true;
                for (var columnIndex = dimension - 1; columnIndex > 0; columnIndex -= 2) {
                  if (columnIndex === 6) {
                    columnIndex--;
                  }
                  for (var i = 0; i < dimension; i++) {
                    var y = readingUp ? dimension - 1 - i : i;
                    for (var columnOffset = 0; columnOffset < 2; columnOffset++) {
                      var x = columnIndex - columnOffset;
                      if (!functionPatternMask.get(x, y)) {
                        bitsRead++;
                        var bit = matrix.get(x, y);
                        if (dataMask({ y, x })) {
                          bit = !bit;
                        }
                        currentByte = pushBit(bit, currentByte);
                        if (bitsRead === 8) {
                          codewords.push(currentByte);
                          bitsRead = 0;
                          currentByte = 0;
                        }
                      }
                    }
                  }
                  readingUp = !readingUp;
                }
                return codewords;
              }
              function readVersion(matrix) {
                var dimension = matrix.height;
                var provisionalVersion = Math.floor((dimension - 17) / 4);
                if (provisionalVersion <= 6) {
                  return version_1.VERSIONS[provisionalVersion - 1];
                }
                var topRightVersionBits = 0;
                for (var y = 5; y >= 0; y--) {
                  for (var x = dimension - 9; x >= dimension - 11; x--) {
                    topRightVersionBits = pushBit(matrix.get(x, y), topRightVersionBits);
                  }
                }
                var bottomLeftVersionBits = 0;
                for (var x = 5; x >= 0; x--) {
                  for (var y = dimension - 9; y >= dimension - 11; y--) {
                    bottomLeftVersionBits = pushBit(matrix.get(x, y), bottomLeftVersionBits);
                  }
                }
                var bestDifference = Infinity;
                var bestVersion;
                for (var _i = 0, VERSIONS_1 = version_1.VERSIONS; _i < VERSIONS_1.length; _i++) {
                  var version = VERSIONS_1[_i];
                  if (version.infoBits === topRightVersionBits || version.infoBits === bottomLeftVersionBits) {
                    return version;
                  }
                  var difference = numBitsDiffering(topRightVersionBits, version.infoBits);
                  if (difference < bestDifference) {
                    bestVersion = version;
                    bestDifference = difference;
                  }
                  difference = numBitsDiffering(bottomLeftVersionBits, version.infoBits);
                  if (difference < bestDifference) {
                    bestVersion = version;
                    bestDifference = difference;
                  }
                }
                if (bestDifference <= 3) {
                  return bestVersion;
                }
              }
              function readFormatInformation(matrix) {
                var topLeftFormatInfoBits = 0;
                for (var x = 0; x <= 8; x++) {
                  if (x !== 6) {
                    topLeftFormatInfoBits = pushBit(matrix.get(x, 8), topLeftFormatInfoBits);
                  }
                }
                for (var y = 7; y >= 0; y--) {
                  if (y !== 6) {
                    topLeftFormatInfoBits = pushBit(matrix.get(8, y), topLeftFormatInfoBits);
                  }
                }
                var dimension = matrix.height;
                var topRightBottomRightFormatInfoBits = 0;
                for (var y = dimension - 1; y >= dimension - 7; y--) {
                  topRightBottomRightFormatInfoBits = pushBit(matrix.get(8, y), topRightBottomRightFormatInfoBits);
                }
                for (var x = dimension - 8; x < dimension; x++) {
                  topRightBottomRightFormatInfoBits = pushBit(matrix.get(x, 8), topRightBottomRightFormatInfoBits);
                }
                var bestDifference = Infinity;
                var bestFormatInfo = null;
                for (var _i = 0, FORMAT_INFO_TABLE_1 = FORMAT_INFO_TABLE; _i < FORMAT_INFO_TABLE_1.length; _i++) {
                  var _a = FORMAT_INFO_TABLE_1[_i], bits = _a.bits, formatInfo = _a.formatInfo;
                  if (bits === topLeftFormatInfoBits || bits === topRightBottomRightFormatInfoBits) {
                    return formatInfo;
                  }
                  var difference = numBitsDiffering(topLeftFormatInfoBits, bits);
                  if (difference < bestDifference) {
                    bestFormatInfo = formatInfo;
                    bestDifference = difference;
                  }
                  if (topLeftFormatInfoBits !== topRightBottomRightFormatInfoBits) {
                    difference = numBitsDiffering(topRightBottomRightFormatInfoBits, bits);
                    if (difference < bestDifference) {
                      bestFormatInfo = formatInfo;
                      bestDifference = difference;
                    }
                  }
                }
                if (bestDifference <= 3) {
                  return bestFormatInfo;
                }
                return null;
              }
              function getDataBlocks(codewords, version, ecLevel) {
                var ecInfo = version.errorCorrectionLevels[ecLevel];
                var dataBlocks = [];
                var totalCodewords = 0;
                ecInfo.ecBlocks.forEach(function(block) {
                  for (var i2 = 0; i2 < block.numBlocks; i2++) {
                    dataBlocks.push({ numDataCodewords: block.dataCodewordsPerBlock, codewords: [] });
                    totalCodewords += block.dataCodewordsPerBlock + ecInfo.ecCodewordsPerBlock;
                  }
                });
                if (codewords.length < totalCodewords) {
                  return null;
                }
                codewords = codewords.slice(0, totalCodewords);
                var shortBlockSize = ecInfo.ecBlocks[0].dataCodewordsPerBlock;
                for (var i = 0; i < shortBlockSize; i++) {
                  for (var _i = 0, dataBlocks_1 = dataBlocks; _i < dataBlocks_1.length; _i++) {
                    var dataBlock = dataBlocks_1[_i];
                    dataBlock.codewords.push(codewords.shift());
                  }
                }
                if (ecInfo.ecBlocks.length > 1) {
                  var smallBlockCount = ecInfo.ecBlocks[0].numBlocks;
                  var largeBlockCount = ecInfo.ecBlocks[1].numBlocks;
                  for (var i = 0; i < largeBlockCount; i++) {
                    dataBlocks[smallBlockCount + i].codewords.push(codewords.shift());
                  }
                }
                while (codewords.length > 0) {
                  for (var _a = 0, dataBlocks_2 = dataBlocks; _a < dataBlocks_2.length; _a++) {
                    var dataBlock = dataBlocks_2[_a];
                    dataBlock.codewords.push(codewords.shift());
                  }
                }
                return dataBlocks;
              }
              function decodeMatrix(matrix) {
                var version = readVersion(matrix);
                if (!version) {
                  return null;
                }
                var formatInfo = readFormatInformation(matrix);
                if (!formatInfo) {
                  return null;
                }
                var codewords = readCodewords(matrix, version, formatInfo);
                var dataBlocks = getDataBlocks(codewords, version, formatInfo.errorCorrectionLevel);
                if (!dataBlocks) {
                  return null;
                }
                var totalBytes = dataBlocks.reduce(function(a, b) {
                  return a + b.numDataCodewords;
                }, 0);
                var resultBytes = new Uint8ClampedArray(totalBytes);
                var resultIndex = 0;
                for (var _i = 0, dataBlocks_3 = dataBlocks; _i < dataBlocks_3.length; _i++) {
                  var dataBlock = dataBlocks_3[_i];
                  var correctedBytes = reedsolomon_1.decode(dataBlock.codewords, dataBlock.codewords.length - dataBlock.numDataCodewords);
                  if (!correctedBytes) {
                    return null;
                  }
                  for (var i = 0; i < dataBlock.numDataCodewords; i++) {
                    resultBytes[resultIndex++] = correctedBytes[i];
                  }
                }
                try {
                  return decodeData_1.decode(resultBytes, version.versionNumber);
                } catch (_a) {
                  return null;
                }
              }
              function decode(matrix) {
                if (matrix == null) {
                  return null;
                }
                var result = decodeMatrix(matrix);
                if (result) {
                  return result;
                }
                for (var x = 0; x < matrix.width; x++) {
                  for (var y = x + 1; y < matrix.height; y++) {
                    if (matrix.get(x, y) !== matrix.get(y, x)) {
                      matrix.set(x, y, !matrix.get(x, y));
                      matrix.set(y, x, !matrix.get(y, x));
                    }
                  }
                }
                return decodeMatrix(matrix);
              }
              exports2.decode = decode;
            }),
            /* 6 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitStream_1 = __webpack_require__(7);
              var shiftJISTable_1 = __webpack_require__(8);
              var Mode;
              (function(Mode2) {
                Mode2["Numeric"] = "numeric";
                Mode2["Alphanumeric"] = "alphanumeric";
                Mode2["Byte"] = "byte";
                Mode2["Kanji"] = "kanji";
                Mode2["ECI"] = "eci";
              })(Mode = exports2.Mode || (exports2.Mode = {}));
              var ModeByte;
              (function(ModeByte2) {
                ModeByte2[ModeByte2["Terminator"] = 0] = "Terminator";
                ModeByte2[ModeByte2["Numeric"] = 1] = "Numeric";
                ModeByte2[ModeByte2["Alphanumeric"] = 2] = "Alphanumeric";
                ModeByte2[ModeByte2["Byte"] = 4] = "Byte";
                ModeByte2[ModeByte2["Kanji"] = 8] = "Kanji";
                ModeByte2[ModeByte2["ECI"] = 7] = "ECI";
              })(ModeByte || (ModeByte = {}));
              function decodeNumeric(stream, size) {
                var bytes = [];
                var text = "";
                var characterCountSize = [10, 12, 14][size];
                var length = stream.readBits(characterCountSize);
                while (length >= 3) {
                  var num = stream.readBits(10);
                  if (num >= 1e3) {
                    throw new Error("Invalid numeric value above 999");
                  }
                  var a = Math.floor(num / 100);
                  var b = Math.floor(num / 10) % 10;
                  var c = num % 10;
                  bytes.push(48 + a, 48 + b, 48 + c);
                  text += a.toString() + b.toString() + c.toString();
                  length -= 3;
                }
                if (length === 2) {
                  var num = stream.readBits(7);
                  if (num >= 100) {
                    throw new Error("Invalid numeric value above 99");
                  }
                  var a = Math.floor(num / 10);
                  var b = num % 10;
                  bytes.push(48 + a, 48 + b);
                  text += a.toString() + b.toString();
                } else if (length === 1) {
                  var num = stream.readBits(4);
                  if (num >= 10) {
                    throw new Error("Invalid numeric value above 9");
                  }
                  bytes.push(48 + num);
                  text += num.toString();
                }
                return { bytes, text };
              }
              var AlphanumericCharacterCodes = [
                "0",
                "1",
                "2",
                "3",
                "4",
                "5",
                "6",
                "7",
                "8",
                "9",
                "A",
                "B",
                "C",
                "D",
                "E",
                "F",
                "G",
                "H",
                "I",
                "J",
                "K",
                "L",
                "M",
                "N",
                "O",
                "P",
                "Q",
                "R",
                "S",
                "T",
                "U",
                "V",
                "W",
                "X",
                "Y",
                "Z",
                " ",
                "$",
                "%",
                "*",
                "+",
                "-",
                ".",
                "/",
                ":"
              ];
              function decodeAlphanumeric(stream, size) {
                var bytes = [];
                var text = "";
                var characterCountSize = [9, 11, 13][size];
                var length = stream.readBits(characterCountSize);
                while (length >= 2) {
                  var v = stream.readBits(11);
                  var a = Math.floor(v / 45);
                  var b = v % 45;
                  bytes.push(AlphanumericCharacterCodes[a].charCodeAt(0), AlphanumericCharacterCodes[b].charCodeAt(0));
                  text += AlphanumericCharacterCodes[a] + AlphanumericCharacterCodes[b];
                  length -= 2;
                }
                if (length === 1) {
                  var a = stream.readBits(6);
                  bytes.push(AlphanumericCharacterCodes[a].charCodeAt(0));
                  text += AlphanumericCharacterCodes[a];
                }
                return { bytes, text };
              }
              function decodeByte(stream, size) {
                var bytes = [];
                var text = "";
                var characterCountSize = [8, 16, 16][size];
                var length = stream.readBits(characterCountSize);
                for (var i = 0; i < length; i++) {
                  var b = stream.readBits(8);
                  bytes.push(b);
                }
                try {
                  text += decodeURIComponent(bytes.map(function(b2) {
                    return "%" + ("0" + b2.toString(16)).substr(-2);
                  }).join(""));
                } catch (_a) {
                }
                return { bytes, text };
              }
              function decodeKanji(stream, size) {
                var bytes = [];
                var text = "";
                var characterCountSize = [8, 10, 12][size];
                var length = stream.readBits(characterCountSize);
                for (var i = 0; i < length; i++) {
                  var k = stream.readBits(13);
                  var c = Math.floor(k / 192) << 8 | k % 192;
                  if (c < 7936) {
                    c += 33088;
                  } else {
                    c += 49472;
                  }
                  bytes.push(c >> 8, c & 255);
                  text += String.fromCharCode(shiftJISTable_1.shiftJISTable[c]);
                }
                return { bytes, text };
              }
              function decode(data, version) {
                var _a, _b, _c, _d;
                var stream = new BitStream_1.BitStream(data);
                var size = version <= 9 ? 0 : version <= 26 ? 1 : 2;
                var result = {
                  text: "",
                  bytes: [],
                  chunks: [],
                  version
                };
                while (stream.available() >= 4) {
                  var mode = stream.readBits(4);
                  if (mode === ModeByte.Terminator) {
                    return result;
                  } else if (mode === ModeByte.ECI) {
                    if (stream.readBits(1) === 0) {
                      result.chunks.push({
                        type: Mode.ECI,
                        assignmentNumber: stream.readBits(7)
                      });
                    } else if (stream.readBits(1) === 0) {
                      result.chunks.push({
                        type: Mode.ECI,
                        assignmentNumber: stream.readBits(14)
                      });
                    } else if (stream.readBits(1) === 0) {
                      result.chunks.push({
                        type: Mode.ECI,
                        assignmentNumber: stream.readBits(21)
                      });
                    } else {
                      result.chunks.push({
                        type: Mode.ECI,
                        assignmentNumber: -1
                      });
                    }
                  } else if (mode === ModeByte.Numeric) {
                    var numericResult = decodeNumeric(stream, size);
                    result.text += numericResult.text;
                    (_a = result.bytes).push.apply(_a, numericResult.bytes);
                    result.chunks.push({
                      type: Mode.Numeric,
                      text: numericResult.text
                    });
                  } else if (mode === ModeByte.Alphanumeric) {
                    var alphanumericResult = decodeAlphanumeric(stream, size);
                    result.text += alphanumericResult.text;
                    (_b = result.bytes).push.apply(_b, alphanumericResult.bytes);
                    result.chunks.push({
                      type: Mode.Alphanumeric,
                      text: alphanumericResult.text
                    });
                  } else if (mode === ModeByte.Byte) {
                    var byteResult = decodeByte(stream, size);
                    result.text += byteResult.text;
                    (_c = result.bytes).push.apply(_c, byteResult.bytes);
                    result.chunks.push({
                      type: Mode.Byte,
                      bytes: byteResult.bytes,
                      text: byteResult.text
                    });
                  } else if (mode === ModeByte.Kanji) {
                    var kanjiResult = decodeKanji(stream, size);
                    result.text += kanjiResult.text;
                    (_d = result.bytes).push.apply(_d, kanjiResult.bytes);
                    result.chunks.push({
                      type: Mode.Kanji,
                      bytes: kanjiResult.bytes,
                      text: kanjiResult.text
                    });
                  }
                }
                if (stream.available() === 0 || stream.readBits(stream.available()) === 0) {
                  return result;
                }
              }
              exports2.decode = decode;
            }),
            /* 7 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitStream = (
                /** @class */
                (function() {
                  function BitStream2(bytes) {
                    this.byteOffset = 0;
                    this.bitOffset = 0;
                    this.bytes = bytes;
                  }
                  BitStream2.prototype.readBits = function(numBits) {
                    if (numBits < 1 || numBits > 32 || numBits > this.available()) {
                      throw new Error("Cannot read " + numBits.toString() + " bits");
                    }
                    var result = 0;
                    if (this.bitOffset > 0) {
                      var bitsLeft = 8 - this.bitOffset;
                      var toRead = numBits < bitsLeft ? numBits : bitsLeft;
                      var bitsToNotRead = bitsLeft - toRead;
                      var mask = 255 >> 8 - toRead << bitsToNotRead;
                      result = (this.bytes[this.byteOffset] & mask) >> bitsToNotRead;
                      numBits -= toRead;
                      this.bitOffset += toRead;
                      if (this.bitOffset === 8) {
                        this.bitOffset = 0;
                        this.byteOffset++;
                      }
                    }
                    if (numBits > 0) {
                      while (numBits >= 8) {
                        result = result << 8 | this.bytes[this.byteOffset] & 255;
                        this.byteOffset++;
                        numBits -= 8;
                      }
                      if (numBits > 0) {
                        var bitsToNotRead = 8 - numBits;
                        var mask = 255 >> bitsToNotRead << bitsToNotRead;
                        result = result << numBits | (this.bytes[this.byteOffset] & mask) >> bitsToNotRead;
                        this.bitOffset += numBits;
                      }
                    }
                    return result;
                  };
                  BitStream2.prototype.available = function() {
                    return 8 * (this.bytes.length - this.byteOffset) - this.bitOffset;
                  };
                  return BitStream2;
                })()
              );
              exports2.BitStream = BitStream;
            }),
            /* 8 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              exports2.shiftJISTable = {
                32: 32,
                33: 33,
                34: 34,
                35: 35,
                36: 36,
                37: 37,
                38: 38,
                39: 39,
                40: 40,
                41: 41,
                42: 42,
                43: 43,
                44: 44,
                45: 45,
                46: 46,
                47: 47,
                48: 48,
                49: 49,
                50: 50,
                51: 51,
                52: 52,
                53: 53,
                54: 54,
                55: 55,
                56: 56,
                57: 57,
                58: 58,
                59: 59,
                60: 60,
                61: 61,
                62: 62,
                63: 63,
                64: 64,
                65: 65,
                66: 66,
                67: 67,
                68: 68,
                69: 69,
                70: 70,
                71: 71,
                72: 72,
                73: 73,
                74: 74,
                75: 75,
                76: 76,
                77: 77,
                78: 78,
                79: 79,
                80: 80,
                81: 81,
                82: 82,
                83: 83,
                84: 84,
                85: 85,
                86: 86,
                87: 87,
                88: 88,
                89: 89,
                90: 90,
                91: 91,
                92: 165,
                93: 93,
                94: 94,
                95: 95,
                96: 96,
                97: 97,
                98: 98,
                99: 99,
                100: 100,
                101: 101,
                102: 102,
                103: 103,
                104: 104,
                105: 105,
                106: 106,
                107: 107,
                108: 108,
                109: 109,
                110: 110,
                111: 111,
                112: 112,
                113: 113,
                114: 114,
                115: 115,
                116: 116,
                117: 117,
                118: 118,
                119: 119,
                120: 120,
                121: 121,
                122: 122,
                123: 123,
                124: 124,
                125: 125,
                126: 8254,
                33088: 12288,
                33089: 12289,
                33090: 12290,
                33091: 65292,
                33092: 65294,
                33093: 12539,
                33094: 65306,
                33095: 65307,
                33096: 65311,
                33097: 65281,
                33098: 12443,
                33099: 12444,
                33100: 180,
                33101: 65344,
                33102: 168,
                33103: 65342,
                33104: 65507,
                33105: 65343,
                33106: 12541,
                33107: 12542,
                33108: 12445,
                33109: 12446,
                33110: 12291,
                33111: 20189,
                33112: 12293,
                33113: 12294,
                33114: 12295,
                33115: 12540,
                33116: 8213,
                33117: 8208,
                33118: 65295,
                33119: 92,
                33120: 12316,
                33121: 8214,
                33122: 65372,
                33123: 8230,
                33124: 8229,
                33125: 8216,
                33126: 8217,
                33127: 8220,
                33128: 8221,
                33129: 65288,
                33130: 65289,
                33131: 12308,
                33132: 12309,
                33133: 65339,
                33134: 65341,
                33135: 65371,
                33136: 65373,
                33137: 12296,
                33138: 12297,
                33139: 12298,
                33140: 12299,
                33141: 12300,
                33142: 12301,
                33143: 12302,
                33144: 12303,
                33145: 12304,
                33146: 12305,
                33147: 65291,
                33148: 8722,
                33149: 177,
                33150: 215,
                33152: 247,
                33153: 65309,
                33154: 8800,
                33155: 65308,
                33156: 65310,
                33157: 8806,
                33158: 8807,
                33159: 8734,
                33160: 8756,
                33161: 9794,
                33162: 9792,
                33163: 176,
                33164: 8242,
                33165: 8243,
                33166: 8451,
                33167: 65509,
                33168: 65284,
                33169: 162,
                33170: 163,
                33171: 65285,
                33172: 65283,
                33173: 65286,
                33174: 65290,
                33175: 65312,
                33176: 167,
                33177: 9734,
                33178: 9733,
                33179: 9675,
                33180: 9679,
                33181: 9678,
                33182: 9671,
                33183: 9670,
                33184: 9633,
                33185: 9632,
                33186: 9651,
                33187: 9650,
                33188: 9661,
                33189: 9660,
                33190: 8251,
                33191: 12306,
                33192: 8594,
                33193: 8592,
                33194: 8593,
                33195: 8595,
                33196: 12307,
                33208: 8712,
                33209: 8715,
                33210: 8838,
                33211: 8839,
                33212: 8834,
                33213: 8835,
                33214: 8746,
                33215: 8745,
                33224: 8743,
                33225: 8744,
                33226: 172,
                33227: 8658,
                33228: 8660,
                33229: 8704,
                33230: 8707,
                33242: 8736,
                33243: 8869,
                33244: 8978,
                33245: 8706,
                33246: 8711,
                33247: 8801,
                33248: 8786,
                33249: 8810,
                33250: 8811,
                33251: 8730,
                33252: 8765,
                33253: 8733,
                33254: 8757,
                33255: 8747,
                33256: 8748,
                33264: 8491,
                33265: 8240,
                33266: 9839,
                33267: 9837,
                33268: 9834,
                33269: 8224,
                33270: 8225,
                33271: 182,
                33276: 9711,
                33359: 65296,
                33360: 65297,
                33361: 65298,
                33362: 65299,
                33363: 65300,
                33364: 65301,
                33365: 65302,
                33366: 65303,
                33367: 65304,
                33368: 65305,
                33376: 65313,
                33377: 65314,
                33378: 65315,
                33379: 65316,
                33380: 65317,
                33381: 65318,
                33382: 65319,
                33383: 65320,
                33384: 65321,
                33385: 65322,
                33386: 65323,
                33387: 65324,
                33388: 65325,
                33389: 65326,
                33390: 65327,
                33391: 65328,
                33392: 65329,
                33393: 65330,
                33394: 65331,
                33395: 65332,
                33396: 65333,
                33397: 65334,
                33398: 65335,
                33399: 65336,
                33400: 65337,
                33401: 65338,
                33409: 65345,
                33410: 65346,
                33411: 65347,
                33412: 65348,
                33413: 65349,
                33414: 65350,
                33415: 65351,
                33416: 65352,
                33417: 65353,
                33418: 65354,
                33419: 65355,
                33420: 65356,
                33421: 65357,
                33422: 65358,
                33423: 65359,
                33424: 65360,
                33425: 65361,
                33426: 65362,
                33427: 65363,
                33428: 65364,
                33429: 65365,
                33430: 65366,
                33431: 65367,
                33432: 65368,
                33433: 65369,
                33434: 65370,
                33439: 12353,
                33440: 12354,
                33441: 12355,
                33442: 12356,
                33443: 12357,
                33444: 12358,
                33445: 12359,
                33446: 12360,
                33447: 12361,
                33448: 12362,
                33449: 12363,
                33450: 12364,
                33451: 12365,
                33452: 12366,
                33453: 12367,
                33454: 12368,
                33455: 12369,
                33456: 12370,
                33457: 12371,
                33458: 12372,
                33459: 12373,
                33460: 12374,
                33461: 12375,
                33462: 12376,
                33463: 12377,
                33464: 12378,
                33465: 12379,
                33466: 12380,
                33467: 12381,
                33468: 12382,
                33469: 12383,
                33470: 12384,
                33471: 12385,
                33472: 12386,
                33473: 12387,
                33474: 12388,
                33475: 12389,
                33476: 12390,
                33477: 12391,
                33478: 12392,
                33479: 12393,
                33480: 12394,
                33481: 12395,
                33482: 12396,
                33483: 12397,
                33484: 12398,
                33485: 12399,
                33486: 12400,
                33487: 12401,
                33488: 12402,
                33489: 12403,
                33490: 12404,
                33491: 12405,
                33492: 12406,
                33493: 12407,
                33494: 12408,
                33495: 12409,
                33496: 12410,
                33497: 12411,
                33498: 12412,
                33499: 12413,
                33500: 12414,
                33501: 12415,
                33502: 12416,
                33503: 12417,
                33504: 12418,
                33505: 12419,
                33506: 12420,
                33507: 12421,
                33508: 12422,
                33509: 12423,
                33510: 12424,
                33511: 12425,
                33512: 12426,
                33513: 12427,
                33514: 12428,
                33515: 12429,
                33516: 12430,
                33517: 12431,
                33518: 12432,
                33519: 12433,
                33520: 12434,
                33521: 12435,
                33600: 12449,
                33601: 12450,
                33602: 12451,
                33603: 12452,
                33604: 12453,
                33605: 12454,
                33606: 12455,
                33607: 12456,
                33608: 12457,
                33609: 12458,
                33610: 12459,
                33611: 12460,
                33612: 12461,
                33613: 12462,
                33614: 12463,
                33615: 12464,
                33616: 12465,
                33617: 12466,
                33618: 12467,
                33619: 12468,
                33620: 12469,
                33621: 12470,
                33622: 12471,
                33623: 12472,
                33624: 12473,
                33625: 12474,
                33626: 12475,
                33627: 12476,
                33628: 12477,
                33629: 12478,
                33630: 12479,
                33631: 12480,
                33632: 12481,
                33633: 12482,
                33634: 12483,
                33635: 12484,
                33636: 12485,
                33637: 12486,
                33638: 12487,
                33639: 12488,
                33640: 12489,
                33641: 12490,
                33642: 12491,
                33643: 12492,
                33644: 12493,
                33645: 12494,
                33646: 12495,
                33647: 12496,
                33648: 12497,
                33649: 12498,
                33650: 12499,
                33651: 12500,
                33652: 12501,
                33653: 12502,
                33654: 12503,
                33655: 12504,
                33656: 12505,
                33657: 12506,
                33658: 12507,
                33659: 12508,
                33660: 12509,
                33661: 12510,
                33662: 12511,
                33664: 12512,
                33665: 12513,
                33666: 12514,
                33667: 12515,
                33668: 12516,
                33669: 12517,
                33670: 12518,
                33671: 12519,
                33672: 12520,
                33673: 12521,
                33674: 12522,
                33675: 12523,
                33676: 12524,
                33677: 12525,
                33678: 12526,
                33679: 12527,
                33680: 12528,
                33681: 12529,
                33682: 12530,
                33683: 12531,
                33684: 12532,
                33685: 12533,
                33686: 12534,
                33695: 913,
                33696: 914,
                33697: 915,
                33698: 916,
                33699: 917,
                33700: 918,
                33701: 919,
                33702: 920,
                33703: 921,
                33704: 922,
                33705: 923,
                33706: 924,
                33707: 925,
                33708: 926,
                33709: 927,
                33710: 928,
                33711: 929,
                33712: 931,
                33713: 932,
                33714: 933,
                33715: 934,
                33716: 935,
                33717: 936,
                33718: 937,
                33727: 945,
                33728: 946,
                33729: 947,
                33730: 948,
                33731: 949,
                33732: 950,
                33733: 951,
                33734: 952,
                33735: 953,
                33736: 954,
                33737: 955,
                33738: 956,
                33739: 957,
                33740: 958,
                33741: 959,
                33742: 960,
                33743: 961,
                33744: 963,
                33745: 964,
                33746: 965,
                33747: 966,
                33748: 967,
                33749: 968,
                33750: 969,
                33856: 1040,
                33857: 1041,
                33858: 1042,
                33859: 1043,
                33860: 1044,
                33861: 1045,
                33862: 1025,
                33863: 1046,
                33864: 1047,
                33865: 1048,
                33866: 1049,
                33867: 1050,
                33868: 1051,
                33869: 1052,
                33870: 1053,
                33871: 1054,
                33872: 1055,
                33873: 1056,
                33874: 1057,
                33875: 1058,
                33876: 1059,
                33877: 1060,
                33878: 1061,
                33879: 1062,
                33880: 1063,
                33881: 1064,
                33882: 1065,
                33883: 1066,
                33884: 1067,
                33885: 1068,
                33886: 1069,
                33887: 1070,
                33888: 1071,
                33904: 1072,
                33905: 1073,
                33906: 1074,
                33907: 1075,
                33908: 1076,
                33909: 1077,
                33910: 1105,
                33911: 1078,
                33912: 1079,
                33913: 1080,
                33914: 1081,
                33915: 1082,
                33916: 1083,
                33917: 1084,
                33918: 1085,
                33920: 1086,
                33921: 1087,
                33922: 1088,
                33923: 1089,
                33924: 1090,
                33925: 1091,
                33926: 1092,
                33927: 1093,
                33928: 1094,
                33929: 1095,
                33930: 1096,
                33931: 1097,
                33932: 1098,
                33933: 1099,
                33934: 1100,
                33935: 1101,
                33936: 1102,
                33937: 1103,
                33951: 9472,
                33952: 9474,
                33953: 9484,
                33954: 9488,
                33955: 9496,
                33956: 9492,
                33957: 9500,
                33958: 9516,
                33959: 9508,
                33960: 9524,
                33961: 9532,
                33962: 9473,
                33963: 9475,
                33964: 9487,
                33965: 9491,
                33966: 9499,
                33967: 9495,
                33968: 9507,
                33969: 9523,
                33970: 9515,
                33971: 9531,
                33972: 9547,
                33973: 9504,
                33974: 9519,
                33975: 9512,
                33976: 9527,
                33977: 9535,
                33978: 9501,
                33979: 9520,
                33980: 9509,
                33981: 9528,
                33982: 9538,
                34975: 20124,
                34976: 21782,
                34977: 23043,
                34978: 38463,
                34979: 21696,
                34980: 24859,
                34981: 25384,
                34982: 23030,
                34983: 36898,
                34984: 33909,
                34985: 33564,
                34986: 31312,
                34987: 24746,
                34988: 25569,
                34989: 28197,
                34990: 26093,
                34991: 33894,
                34992: 33446,
                34993: 39925,
                34994: 26771,
                34995: 22311,
                34996: 26017,
                34997: 25201,
                34998: 23451,
                34999: 22992,
                35e3: 34427,
                35001: 39156,
                35002: 32098,
                35003: 32190,
                35004: 39822,
                35005: 25110,
                35006: 31903,
                35007: 34999,
                35008: 23433,
                35009: 24245,
                35010: 25353,
                35011: 26263,
                35012: 26696,
                35013: 38343,
                35014: 38797,
                35015: 26447,
                35016: 20197,
                35017: 20234,
                35018: 20301,
                35019: 20381,
                35020: 20553,
                35021: 22258,
                35022: 22839,
                35023: 22996,
                35024: 23041,
                35025: 23561,
                35026: 24799,
                35027: 24847,
                35028: 24944,
                35029: 26131,
                35030: 26885,
                35031: 28858,
                35032: 30031,
                35033: 30064,
                35034: 31227,
                35035: 32173,
                35036: 32239,
                35037: 32963,
                35038: 33806,
                35039: 34915,
                35040: 35586,
                35041: 36949,
                35042: 36986,
                35043: 21307,
                35044: 20117,
                35045: 20133,
                35046: 22495,
                35047: 32946,
                35048: 37057,
                35049: 30959,
                35050: 19968,
                35051: 22769,
                35052: 28322,
                35053: 36920,
                35054: 31282,
                35055: 33576,
                35056: 33419,
                35057: 39983,
                35058: 20801,
                35059: 21360,
                35060: 21693,
                35061: 21729,
                35062: 22240,
                35063: 23035,
                35064: 24341,
                35065: 39154,
                35066: 28139,
                35067: 32996,
                35068: 34093,
                35136: 38498,
                35137: 38512,
                35138: 38560,
                35139: 38907,
                35140: 21515,
                35141: 21491,
                35142: 23431,
                35143: 28879,
                35144: 32701,
                35145: 36802,
                35146: 38632,
                35147: 21359,
                35148: 40284,
                35149: 31418,
                35150: 19985,
                35151: 30867,
                35152: 33276,
                35153: 28198,
                35154: 22040,
                35155: 21764,
                35156: 27421,
                35157: 34074,
                35158: 39995,
                35159: 23013,
                35160: 21417,
                35161: 28006,
                35162: 29916,
                35163: 38287,
                35164: 22082,
                35165: 20113,
                35166: 36939,
                35167: 38642,
                35168: 33615,
                35169: 39180,
                35170: 21473,
                35171: 21942,
                35172: 23344,
                35173: 24433,
                35174: 26144,
                35175: 26355,
                35176: 26628,
                35177: 27704,
                35178: 27891,
                35179: 27945,
                35180: 29787,
                35181: 30408,
                35182: 31310,
                35183: 38964,
                35184: 33521,
                35185: 34907,
                35186: 35424,
                35187: 37613,
                35188: 28082,
                35189: 30123,
                35190: 30410,
                35191: 39365,
                35192: 24742,
                35193: 35585,
                35194: 36234,
                35195: 38322,
                35196: 27022,
                35197: 21421,
                35198: 20870,
                35200: 22290,
                35201: 22576,
                35202: 22852,
                35203: 23476,
                35204: 24310,
                35205: 24616,
                35206: 25513,
                35207: 25588,
                35208: 27839,
                35209: 28436,
                35210: 28814,
                35211: 28948,
                35212: 29017,
                35213: 29141,
                35214: 29503,
                35215: 32257,
                35216: 33398,
                35217: 33489,
                35218: 34199,
                35219: 36960,
                35220: 37467,
                35221: 40219,
                35222: 22633,
                35223: 26044,
                35224: 27738,
                35225: 29989,
                35226: 20985,
                35227: 22830,
                35228: 22885,
                35229: 24448,
                35230: 24540,
                35231: 25276,
                35232: 26106,
                35233: 27178,
                35234: 27431,
                35235: 27572,
                35236: 29579,
                35237: 32705,
                35238: 35158,
                35239: 40236,
                35240: 40206,
                35241: 40644,
                35242: 23713,
                35243: 27798,
                35244: 33659,
                35245: 20740,
                35246: 23627,
                35247: 25014,
                35248: 33222,
                35249: 26742,
                35250: 29281,
                35251: 20057,
                35252: 20474,
                35253: 21368,
                35254: 24681,
                35255: 28201,
                35256: 31311,
                35257: 38899,
                35258: 19979,
                35259: 21270,
                35260: 20206,
                35261: 20309,
                35262: 20285,
                35263: 20385,
                35264: 20339,
                35265: 21152,
                35266: 21487,
                35267: 22025,
                35268: 22799,
                35269: 23233,
                35270: 23478,
                35271: 23521,
                35272: 31185,
                35273: 26247,
                35274: 26524,
                35275: 26550,
                35276: 27468,
                35277: 27827,
                35278: 28779,
                35279: 29634,
                35280: 31117,
                35281: 31166,
                35282: 31292,
                35283: 31623,
                35284: 33457,
                35285: 33499,
                35286: 33540,
                35287: 33655,
                35288: 33775,
                35289: 33747,
                35290: 34662,
                35291: 35506,
                35292: 22057,
                35293: 36008,
                35294: 36838,
                35295: 36942,
                35296: 38686,
                35297: 34442,
                35298: 20420,
                35299: 23784,
                35300: 25105,
                35301: 29273,
                35302: 30011,
                35303: 33253,
                35304: 33469,
                35305: 34558,
                35306: 36032,
                35307: 38597,
                35308: 39187,
                35309: 39381,
                35310: 20171,
                35311: 20250,
                35312: 35299,
                35313: 22238,
                35314: 22602,
                35315: 22730,
                35316: 24315,
                35317: 24555,
                35318: 24618,
                35319: 24724,
                35320: 24674,
                35321: 25040,
                35322: 25106,
                35323: 25296,
                35324: 25913,
                35392: 39745,
                35393: 26214,
                35394: 26800,
                35395: 28023,
                35396: 28784,
                35397: 30028,
                35398: 30342,
                35399: 32117,
                35400: 33445,
                35401: 34809,
                35402: 38283,
                35403: 38542,
                35404: 35997,
                35405: 20977,
                35406: 21182,
                35407: 22806,
                35408: 21683,
                35409: 23475,
                35410: 23830,
                35411: 24936,
                35412: 27010,
                35413: 28079,
                35414: 30861,
                35415: 33995,
                35416: 34903,
                35417: 35442,
                35418: 37799,
                35419: 39608,
                35420: 28012,
                35421: 39336,
                35422: 34521,
                35423: 22435,
                35424: 26623,
                35425: 34510,
                35426: 37390,
                35427: 21123,
                35428: 22151,
                35429: 21508,
                35430: 24275,
                35431: 25313,
                35432: 25785,
                35433: 26684,
                35434: 26680,
                35435: 27579,
                35436: 29554,
                35437: 30906,
                35438: 31339,
                35439: 35226,
                35440: 35282,
                35441: 36203,
                35442: 36611,
                35443: 37101,
                35444: 38307,
                35445: 38548,
                35446: 38761,
                35447: 23398,
                35448: 23731,
                35449: 27005,
                35450: 38989,
                35451: 38990,
                35452: 25499,
                35453: 31520,
                35454: 27179,
                35456: 27263,
                35457: 26806,
                35458: 39949,
                35459: 28511,
                35460: 21106,
                35461: 21917,
                35462: 24688,
                35463: 25324,
                35464: 27963,
                35465: 28167,
                35466: 28369,
                35467: 33883,
                35468: 35088,
                35469: 36676,
                35470: 19988,
                35471: 39993,
                35472: 21494,
                35473: 26907,
                35474: 27194,
                35475: 38788,
                35476: 26666,
                35477: 20828,
                35478: 31427,
                35479: 33970,
                35480: 37340,
                35481: 37772,
                35482: 22107,
                35483: 40232,
                35484: 26658,
                35485: 33541,
                35486: 33841,
                35487: 31909,
                35488: 21e3,
                35489: 33477,
                35490: 29926,
                35491: 20094,
                35492: 20355,
                35493: 20896,
                35494: 23506,
                35495: 21002,
                35496: 21208,
                35497: 21223,
                35498: 24059,
                35499: 21914,
                35500: 22570,
                35501: 23014,
                35502: 23436,
                35503: 23448,
                35504: 23515,
                35505: 24178,
                35506: 24185,
                35507: 24739,
                35508: 24863,
                35509: 24931,
                35510: 25022,
                35511: 25563,
                35512: 25954,
                35513: 26577,
                35514: 26707,
                35515: 26874,
                35516: 27454,
                35517: 27475,
                35518: 27735,
                35519: 28450,
                35520: 28567,
                35521: 28485,
                35522: 29872,
                35523: 29976,
                35524: 30435,
                35525: 30475,
                35526: 31487,
                35527: 31649,
                35528: 31777,
                35529: 32233,
                35530: 32566,
                35531: 32752,
                35532: 32925,
                35533: 33382,
                35534: 33694,
                35535: 35251,
                35536: 35532,
                35537: 36011,
                35538: 36996,
                35539: 37969,
                35540: 38291,
                35541: 38289,
                35542: 38306,
                35543: 38501,
                35544: 38867,
                35545: 39208,
                35546: 33304,
                35547: 20024,
                35548: 21547,
                35549: 23736,
                35550: 24012,
                35551: 29609,
                35552: 30284,
                35553: 30524,
                35554: 23721,
                35555: 32747,
                35556: 36107,
                35557: 38593,
                35558: 38929,
                35559: 38996,
                35560: 39e3,
                35561: 20225,
                35562: 20238,
                35563: 21361,
                35564: 21916,
                35565: 22120,
                35566: 22522,
                35567: 22855,
                35568: 23305,
                35569: 23492,
                35570: 23696,
                35571: 24076,
                35572: 24190,
                35573: 24524,
                35574: 25582,
                35575: 26426,
                35576: 26071,
                35577: 26082,
                35578: 26399,
                35579: 26827,
                35580: 26820,
                35648: 27231,
                35649: 24112,
                35650: 27589,
                35651: 27671,
                35652: 27773,
                35653: 30079,
                35654: 31048,
                35655: 23395,
                35656: 31232,
                35657: 32e3,
                35658: 24509,
                35659: 35215,
                35660: 35352,
                35661: 36020,
                35662: 36215,
                35663: 36556,
                35664: 36637,
                35665: 39138,
                35666: 39438,
                35667: 39740,
                35668: 20096,
                35669: 20605,
                35670: 20736,
                35671: 22931,
                35672: 23452,
                35673: 25135,
                35674: 25216,
                35675: 25836,
                35676: 27450,
                35677: 29344,
                35678: 30097,
                35679: 31047,
                35680: 32681,
                35681: 34811,
                35682: 35516,
                35683: 35696,
                35684: 25516,
                35685: 33738,
                35686: 38816,
                35687: 21513,
                35688: 21507,
                35689: 21931,
                35690: 26708,
                35691: 27224,
                35692: 35440,
                35693: 30759,
                35694: 26485,
                35695: 40653,
                35696: 21364,
                35697: 23458,
                35698: 33050,
                35699: 34384,
                35700: 36870,
                35701: 19992,
                35702: 20037,
                35703: 20167,
                35704: 20241,
                35705: 21450,
                35706: 21560,
                35707: 23470,
                35708: 24339,
                35709: 24613,
                35710: 25937,
                35712: 26429,
                35713: 27714,
                35714: 27762,
                35715: 27875,
                35716: 28792,
                35717: 29699,
                35718: 31350,
                35719: 31406,
                35720: 31496,
                35721: 32026,
                35722: 31998,
                35723: 32102,
                35724: 26087,
                35725: 29275,
                35726: 21435,
                35727: 23621,
                35728: 24040,
                35729: 25298,
                35730: 25312,
                35731: 25369,
                35732: 28192,
                35733: 34394,
                35734: 35377,
                35735: 36317,
                35736: 37624,
                35737: 28417,
                35738: 31142,
                35739: 39770,
                35740: 20136,
                35741: 20139,
                35742: 20140,
                35743: 20379,
                35744: 20384,
                35745: 20689,
                35746: 20807,
                35747: 31478,
                35748: 20849,
                35749: 20982,
                35750: 21332,
                35751: 21281,
                35752: 21375,
                35753: 21483,
                35754: 21932,
                35755: 22659,
                35756: 23777,
                35757: 24375,
                35758: 24394,
                35759: 24623,
                35760: 24656,
                35761: 24685,
                35762: 25375,
                35763: 25945,
                35764: 27211,
                35765: 27841,
                35766: 29378,
                35767: 29421,
                35768: 30703,
                35769: 33016,
                35770: 33029,
                35771: 33288,
                35772: 34126,
                35773: 37111,
                35774: 37857,
                35775: 38911,
                35776: 39255,
                35777: 39514,
                35778: 20208,
                35779: 20957,
                35780: 23597,
                35781: 26241,
                35782: 26989,
                35783: 23616,
                35784: 26354,
                35785: 26997,
                35786: 29577,
                35787: 26704,
                35788: 31873,
                35789: 20677,
                35790: 21220,
                35791: 22343,
                35792: 24062,
                35793: 37670,
                35794: 26020,
                35795: 27427,
                35796: 27453,
                35797: 29748,
                35798: 31105,
                35799: 31165,
                35800: 31563,
                35801: 32202,
                35802: 33465,
                35803: 33740,
                35804: 34943,
                35805: 35167,
                35806: 35641,
                35807: 36817,
                35808: 37329,
                35809: 21535,
                35810: 37504,
                35811: 20061,
                35812: 20534,
                35813: 21477,
                35814: 21306,
                35815: 29399,
                35816: 29590,
                35817: 30697,
                35818: 33510,
                35819: 36527,
                35820: 39366,
                35821: 39368,
                35822: 39378,
                35823: 20855,
                35824: 24858,
                35825: 34398,
                35826: 21936,
                35827: 31354,
                35828: 20598,
                35829: 23507,
                35830: 36935,
                35831: 38533,
                35832: 20018,
                35833: 27355,
                35834: 37351,
                35835: 23633,
                35836: 23624,
                35904: 25496,
                35905: 31391,
                35906: 27795,
                35907: 38772,
                35908: 36705,
                35909: 31402,
                35910: 29066,
                35911: 38536,
                35912: 31874,
                35913: 26647,
                35914: 32368,
                35915: 26705,
                35916: 37740,
                35917: 21234,
                35918: 21531,
                35919: 34219,
                35920: 35347,
                35921: 32676,
                35922: 36557,
                35923: 37089,
                35924: 21350,
                35925: 34952,
                35926: 31041,
                35927: 20418,
                35928: 20670,
                35929: 21009,
                35930: 20804,
                35931: 21843,
                35932: 22317,
                35933: 29674,
                35934: 22411,
                35935: 22865,
                35936: 24418,
                35937: 24452,
                35938: 24693,
                35939: 24950,
                35940: 24935,
                35941: 25001,
                35942: 25522,
                35943: 25658,
                35944: 25964,
                35945: 26223,
                35946: 26690,
                35947: 28179,
                35948: 30054,
                35949: 31293,
                35950: 31995,
                35951: 32076,
                35952: 32153,
                35953: 32331,
                35954: 32619,
                35955: 33550,
                35956: 33610,
                35957: 34509,
                35958: 35336,
                35959: 35427,
                35960: 35686,
                35961: 36605,
                35962: 38938,
                35963: 40335,
                35964: 33464,
                35965: 36814,
                35966: 39912,
                35968: 21127,
                35969: 25119,
                35970: 25731,
                35971: 28608,
                35972: 38553,
                35973: 26689,
                35974: 20625,
                35975: 27424,
                35976: 27770,
                35977: 28500,
                35978: 31348,
                35979: 32080,
                35980: 34880,
                35981: 35363,
                35982: 26376,
                35983: 20214,
                35984: 20537,
                35985: 20518,
                35986: 20581,
                35987: 20860,
                35988: 21048,
                35989: 21091,
                35990: 21927,
                35991: 22287,
                35992: 22533,
                35993: 23244,
                35994: 24314,
                35995: 25010,
                35996: 25080,
                35997: 25331,
                35998: 25458,
                35999: 26908,
                36e3: 27177,
                36001: 29309,
                36002: 29356,
                36003: 29486,
                36004: 30740,
                36005: 30831,
                36006: 32121,
                36007: 30476,
                36008: 32937,
                36009: 35211,
                36010: 35609,
                36011: 36066,
                36012: 36562,
                36013: 36963,
                36014: 37749,
                36015: 38522,
                36016: 38997,
                36017: 39443,
                36018: 40568,
                36019: 20803,
                36020: 21407,
                36021: 21427,
                36022: 24187,
                36023: 24358,
                36024: 28187,
                36025: 28304,
                36026: 29572,
                36027: 29694,
                36028: 32067,
                36029: 33335,
                36030: 35328,
                36031: 35578,
                36032: 38480,
                36033: 20046,
                36034: 20491,
                36035: 21476,
                36036: 21628,
                36037: 22266,
                36038: 22993,
                36039: 23396,
                36040: 24049,
                36041: 24235,
                36042: 24359,
                36043: 25144,
                36044: 25925,
                36045: 26543,
                36046: 28246,
                36047: 29392,
                36048: 31946,
                36049: 34996,
                36050: 32929,
                36051: 32993,
                36052: 33776,
                36053: 34382,
                36054: 35463,
                36055: 36328,
                36056: 37431,
                36057: 38599,
                36058: 39015,
                36059: 40723,
                36060: 20116,
                36061: 20114,
                36062: 20237,
                36063: 21320,
                36064: 21577,
                36065: 21566,
                36066: 23087,
                36067: 24460,
                36068: 24481,
                36069: 24735,
                36070: 26791,
                36071: 27278,
                36072: 29786,
                36073: 30849,
                36074: 35486,
                36075: 35492,
                36076: 35703,
                36077: 37264,
                36078: 20062,
                36079: 39881,
                36080: 20132,
                36081: 20348,
                36082: 20399,
                36083: 20505,
                36084: 20502,
                36085: 20809,
                36086: 20844,
                36087: 21151,
                36088: 21177,
                36089: 21246,
                36090: 21402,
                36091: 21475,
                36092: 21521,
                36160: 21518,
                36161: 21897,
                36162: 22353,
                36163: 22434,
                36164: 22909,
                36165: 23380,
                36166: 23389,
                36167: 23439,
                36168: 24037,
                36169: 24039,
                36170: 24055,
                36171: 24184,
                36172: 24195,
                36173: 24218,
                36174: 24247,
                36175: 24344,
                36176: 24658,
                36177: 24908,
                36178: 25239,
                36179: 25304,
                36180: 25511,
                36181: 25915,
                36182: 26114,
                36183: 26179,
                36184: 26356,
                36185: 26477,
                36186: 26657,
                36187: 26775,
                36188: 27083,
                36189: 27743,
                36190: 27946,
                36191: 28009,
                36192: 28207,
                36193: 28317,
                36194: 30002,
                36195: 30343,
                36196: 30828,
                36197: 31295,
                36198: 31968,
                36199: 32005,
                36200: 32024,
                36201: 32094,
                36202: 32177,
                36203: 32789,
                36204: 32771,
                36205: 32943,
                36206: 32945,
                36207: 33108,
                36208: 33167,
                36209: 33322,
                36210: 33618,
                36211: 34892,
                36212: 34913,
                36213: 35611,
                36214: 36002,
                36215: 36092,
                36216: 37066,
                36217: 37237,
                36218: 37489,
                36219: 30783,
                36220: 37628,
                36221: 38308,
                36222: 38477,
                36224: 38917,
                36225: 39321,
                36226: 39640,
                36227: 40251,
                36228: 21083,
                36229: 21163,
                36230: 21495,
                36231: 21512,
                36232: 22741,
                36233: 25335,
                36234: 28640,
                36235: 35946,
                36236: 36703,
                36237: 40633,
                36238: 20811,
                36239: 21051,
                36240: 21578,
                36241: 22269,
                36242: 31296,
                36243: 37239,
                36244: 40288,
                36245: 40658,
                36246: 29508,
                36247: 28425,
                36248: 33136,
                36249: 29969,
                36250: 24573,
                36251: 24794,
                36252: 39592,
                36253: 29403,
                36254: 36796,
                36255: 27492,
                36256: 38915,
                36257: 20170,
                36258: 22256,
                36259: 22372,
                36260: 22718,
                36261: 23130,
                36262: 24680,
                36263: 25031,
                36264: 26127,
                36265: 26118,
                36266: 26681,
                36267: 26801,
                36268: 28151,
                36269: 30165,
                36270: 32058,
                36271: 33390,
                36272: 39746,
                36273: 20123,
                36274: 20304,
                36275: 21449,
                36276: 21766,
                36277: 23919,
                36278: 24038,
                36279: 24046,
                36280: 26619,
                36281: 27801,
                36282: 29811,
                36283: 30722,
                36284: 35408,
                36285: 37782,
                36286: 35039,
                36287: 22352,
                36288: 24231,
                36289: 25387,
                36290: 20661,
                36291: 20652,
                36292: 20877,
                36293: 26368,
                36294: 21705,
                36295: 22622,
                36296: 22971,
                36297: 23472,
                36298: 24425,
                36299: 25165,
                36300: 25505,
                36301: 26685,
                36302: 27507,
                36303: 28168,
                36304: 28797,
                36305: 37319,
                36306: 29312,
                36307: 30741,
                36308: 30758,
                36309: 31085,
                36310: 25998,
                36311: 32048,
                36312: 33756,
                36313: 35009,
                36314: 36617,
                36315: 38555,
                36316: 21092,
                36317: 22312,
                36318: 26448,
                36319: 32618,
                36320: 36001,
                36321: 20916,
                36322: 22338,
                36323: 38442,
                36324: 22586,
                36325: 27018,
                36326: 32948,
                36327: 21682,
                36328: 23822,
                36329: 22524,
                36330: 30869,
                36331: 40442,
                36332: 20316,
                36333: 21066,
                36334: 21643,
                36335: 25662,
                36336: 26152,
                36337: 26388,
                36338: 26613,
                36339: 31364,
                36340: 31574,
                36341: 32034,
                36342: 37679,
                36343: 26716,
                36344: 39853,
                36345: 31545,
                36346: 21273,
                36347: 20874,
                36348: 21047,
                36416: 23519,
                36417: 25334,
                36418: 25774,
                36419: 25830,
                36420: 26413,
                36421: 27578,
                36422: 34217,
                36423: 38609,
                36424: 30352,
                36425: 39894,
                36426: 25420,
                36427: 37638,
                36428: 39851,
                36429: 30399,
                36430: 26194,
                36431: 19977,
                36432: 20632,
                36433: 21442,
                36434: 23665,
                36435: 24808,
                36436: 25746,
                36437: 25955,
                36438: 26719,
                36439: 29158,
                36440: 29642,
                36441: 29987,
                36442: 31639,
                36443: 32386,
                36444: 34453,
                36445: 35715,
                36446: 36059,
                36447: 37240,
                36448: 39184,
                36449: 26028,
                36450: 26283,
                36451: 27531,
                36452: 20181,
                36453: 20180,
                36454: 20282,
                36455: 20351,
                36456: 21050,
                36457: 21496,
                36458: 21490,
                36459: 21987,
                36460: 22235,
                36461: 22763,
                36462: 22987,
                36463: 22985,
                36464: 23039,
                36465: 23376,
                36466: 23629,
                36467: 24066,
                36468: 24107,
                36469: 24535,
                36470: 24605,
                36471: 25351,
                36472: 25903,
                36473: 23388,
                36474: 26031,
                36475: 26045,
                36476: 26088,
                36477: 26525,
                36478: 27490,
                36480: 27515,
                36481: 27663,
                36482: 29509,
                36483: 31049,
                36484: 31169,
                36485: 31992,
                36486: 32025,
                36487: 32043,
                36488: 32930,
                36489: 33026,
                36490: 33267,
                36491: 35222,
                36492: 35422,
                36493: 35433,
                36494: 35430,
                36495: 35468,
                36496: 35566,
                36497: 36039,
                36498: 36060,
                36499: 38604,
                36500: 39164,
                36501: 27503,
                36502: 20107,
                36503: 20284,
                36504: 20365,
                36505: 20816,
                36506: 23383,
                36507: 23546,
                36508: 24904,
                36509: 25345,
                36510: 26178,
                36511: 27425,
                36512: 28363,
                36513: 27835,
                36514: 29246,
                36515: 29885,
                36516: 30164,
                36517: 30913,
                36518: 31034,
                36519: 32780,
                36520: 32819,
                36521: 33258,
                36522: 33940,
                36523: 36766,
                36524: 27728,
                36525: 40575,
                36526: 24335,
                36527: 35672,
                36528: 40235,
                36529: 31482,
                36530: 36600,
                36531: 23437,
                36532: 38635,
                36533: 19971,
                36534: 21489,
                36535: 22519,
                36536: 22833,
                36537: 23241,
                36538: 23460,
                36539: 24713,
                36540: 28287,
                36541: 28422,
                36542: 30142,
                36543: 36074,
                36544: 23455,
                36545: 34048,
                36546: 31712,
                36547: 20594,
                36548: 26612,
                36549: 33437,
                36550: 23649,
                36551: 34122,
                36552: 32286,
                36553: 33294,
                36554: 20889,
                36555: 23556,
                36556: 25448,
                36557: 36198,
                36558: 26012,
                36559: 29038,
                36560: 31038,
                36561: 32023,
                36562: 32773,
                36563: 35613,
                36564: 36554,
                36565: 36974,
                36566: 34503,
                36567: 37034,
                36568: 20511,
                36569: 21242,
                36570: 23610,
                36571: 26451,
                36572: 28796,
                36573: 29237,
                36574: 37196,
                36575: 37320,
                36576: 37675,
                36577: 33509,
                36578: 23490,
                36579: 24369,
                36580: 24825,
                36581: 20027,
                36582: 21462,
                36583: 23432,
                36584: 25163,
                36585: 26417,
                36586: 27530,
                36587: 29417,
                36588: 29664,
                36589: 31278,
                36590: 33131,
                36591: 36259,
                36592: 37202,
                36593: 39318,
                36594: 20754,
                36595: 21463,
                36596: 21610,
                36597: 23551,
                36598: 25480,
                36599: 27193,
                36600: 32172,
                36601: 38656,
                36602: 22234,
                36603: 21454,
                36604: 21608,
                36672: 23447,
                36673: 23601,
                36674: 24030,
                36675: 20462,
                36676: 24833,
                36677: 25342,
                36678: 27954,
                36679: 31168,
                36680: 31179,
                36681: 32066,
                36682: 32333,
                36683: 32722,
                36684: 33261,
                36685: 33311,
                36686: 33936,
                36687: 34886,
                36688: 35186,
                36689: 35728,
                36690: 36468,
                36691: 36655,
                36692: 36913,
                36693: 37195,
                36694: 37228,
                36695: 38598,
                36696: 37276,
                36697: 20160,
                36698: 20303,
                36699: 20805,
                36700: 21313,
                36701: 24467,
                36702: 25102,
                36703: 26580,
                36704: 27713,
                36705: 28171,
                36706: 29539,
                36707: 32294,
                36708: 37325,
                36709: 37507,
                36710: 21460,
                36711: 22809,
                36712: 23487,
                36713: 28113,
                36714: 31069,
                36715: 32302,
                36716: 31899,
                36717: 22654,
                36718: 29087,
                36719: 20986,
                36720: 34899,
                36721: 36848,
                36722: 20426,
                36723: 23803,
                36724: 26149,
                36725: 30636,
                36726: 31459,
                36727: 33308,
                36728: 39423,
                36729: 20934,
                36730: 24490,
                36731: 26092,
                36732: 26991,
                36733: 27529,
                36734: 28147,
                36736: 28310,
                36737: 28516,
                36738: 30462,
                36739: 32020,
                36740: 24033,
                36741: 36981,
                36742: 37255,
                36743: 38918,
                36744: 20966,
                36745: 21021,
                36746: 25152,
                36747: 26257,
                36748: 26329,
                36749: 28186,
                36750: 24246,
                36751: 32210,
                36752: 32626,
                36753: 26360,
                36754: 34223,
                36755: 34295,
                36756: 35576,
                36757: 21161,
                36758: 21465,
                36759: 22899,
                36760: 24207,
                36761: 24464,
                36762: 24661,
                36763: 37604,
                36764: 38500,
                36765: 20663,
                36766: 20767,
                36767: 21213,
                36768: 21280,
                36769: 21319,
                36770: 21484,
                36771: 21736,
                36772: 21830,
                36773: 21809,
                36774: 22039,
                36775: 22888,
                36776: 22974,
                36777: 23100,
                36778: 23477,
                36779: 23558,
                36780: 23567,
                36781: 23569,
                36782: 23578,
                36783: 24196,
                36784: 24202,
                36785: 24288,
                36786: 24432,
                36787: 25215,
                36788: 25220,
                36789: 25307,
                36790: 25484,
                36791: 25463,
                36792: 26119,
                36793: 26124,
                36794: 26157,
                36795: 26230,
                36796: 26494,
                36797: 26786,
                36798: 27167,
                36799: 27189,
                36800: 27836,
                36801: 28040,
                36802: 28169,
                36803: 28248,
                36804: 28988,
                36805: 28966,
                36806: 29031,
                36807: 30151,
                36808: 30465,
                36809: 30813,
                36810: 30977,
                36811: 31077,
                36812: 31216,
                36813: 31456,
                36814: 31505,
                36815: 31911,
                36816: 32057,
                36817: 32918,
                36818: 33750,
                36819: 33931,
                36820: 34121,
                36821: 34909,
                36822: 35059,
                36823: 35359,
                36824: 35388,
                36825: 35412,
                36826: 35443,
                36827: 35937,
                36828: 36062,
                36829: 37284,
                36830: 37478,
                36831: 37758,
                36832: 37912,
                36833: 38556,
                36834: 38808,
                36835: 19978,
                36836: 19976,
                36837: 19998,
                36838: 20055,
                36839: 20887,
                36840: 21104,
                36841: 22478,
                36842: 22580,
                36843: 22732,
                36844: 23330,
                36845: 24120,
                36846: 24773,
                36847: 25854,
                36848: 26465,
                36849: 26454,
                36850: 27972,
                36851: 29366,
                36852: 30067,
                36853: 31331,
                36854: 33976,
                36855: 35698,
                36856: 37304,
                36857: 37664,
                36858: 22065,
                36859: 22516,
                36860: 39166,
                36928: 25325,
                36929: 26893,
                36930: 27542,
                36931: 29165,
                36932: 32340,
                36933: 32887,
                36934: 33394,
                36935: 35302,
                36936: 39135,
                36937: 34645,
                36938: 36785,
                36939: 23611,
                36940: 20280,
                36941: 20449,
                36942: 20405,
                36943: 21767,
                36944: 23072,
                36945: 23517,
                36946: 23529,
                36947: 24515,
                36948: 24910,
                36949: 25391,
                36950: 26032,
                36951: 26187,
                36952: 26862,
                36953: 27035,
                36954: 28024,
                36955: 28145,
                36956: 30003,
                36957: 30137,
                36958: 30495,
                36959: 31070,
                36960: 31206,
                36961: 32051,
                36962: 33251,
                36963: 33455,
                36964: 34218,
                36965: 35242,
                36966: 35386,
                36967: 36523,
                36968: 36763,
                36969: 36914,
                36970: 37341,
                36971: 38663,
                36972: 20154,
                36973: 20161,
                36974: 20995,
                36975: 22645,
                36976: 22764,
                36977: 23563,
                36978: 29978,
                36979: 23613,
                36980: 33102,
                36981: 35338,
                36982: 36805,
                36983: 38499,
                36984: 38765,
                36985: 31525,
                36986: 35535,
                36987: 38920,
                36988: 37218,
                36989: 22259,
                36990: 21416,
                36992: 36887,
                36993: 21561,
                36994: 22402,
                36995: 24101,
                36996: 25512,
                36997: 27700,
                36998: 28810,
                36999: 30561,
                37e3: 31883,
                37001: 32736,
                37002: 34928,
                37003: 36930,
                37004: 37204,
                37005: 37648,
                37006: 37656,
                37007: 38543,
                37008: 29790,
                37009: 39620,
                37010: 23815,
                37011: 23913,
                37012: 25968,
                37013: 26530,
                37014: 36264,
                37015: 38619,
                37016: 25454,
                37017: 26441,
                37018: 26905,
                37019: 33733,
                37020: 38935,
                37021: 38592,
                37022: 35070,
                37023: 28548,
                37024: 25722,
                37025: 23544,
                37026: 19990,
                37027: 28716,
                37028: 30045,
                37029: 26159,
                37030: 20932,
                37031: 21046,
                37032: 21218,
                37033: 22995,
                37034: 24449,
                37035: 24615,
                37036: 25104,
                37037: 25919,
                37038: 25972,
                37039: 26143,
                37040: 26228,
                37041: 26866,
                37042: 26646,
                37043: 27491,
                37044: 28165,
                37045: 29298,
                37046: 29983,
                37047: 30427,
                37048: 31934,
                37049: 32854,
                37050: 22768,
                37051: 35069,
                37052: 35199,
                37053: 35488,
                37054: 35475,
                37055: 35531,
                37056: 36893,
                37057: 37266,
                37058: 38738,
                37059: 38745,
                37060: 25993,
                37061: 31246,
                37062: 33030,
                37063: 38587,
                37064: 24109,
                37065: 24796,
                37066: 25114,
                37067: 26021,
                37068: 26132,
                37069: 26512,
                37070: 30707,
                37071: 31309,
                37072: 31821,
                37073: 32318,
                37074: 33034,
                37075: 36012,
                37076: 36196,
                37077: 36321,
                37078: 36447,
                37079: 30889,
                37080: 20999,
                37081: 25305,
                37082: 25509,
                37083: 25666,
                37084: 25240,
                37085: 35373,
                37086: 31363,
                37087: 31680,
                37088: 35500,
                37089: 38634,
                37090: 32118,
                37091: 33292,
                37092: 34633,
                37093: 20185,
                37094: 20808,
                37095: 21315,
                37096: 21344,
                37097: 23459,
                37098: 23554,
                37099: 23574,
                37100: 24029,
                37101: 25126,
                37102: 25159,
                37103: 25776,
                37104: 26643,
                37105: 26676,
                37106: 27849,
                37107: 27973,
                37108: 27927,
                37109: 26579,
                37110: 28508,
                37111: 29006,
                37112: 29053,
                37113: 26059,
                37114: 31359,
                37115: 31661,
                37116: 32218,
                37184: 32330,
                37185: 32680,
                37186: 33146,
                37187: 33307,
                37188: 33337,
                37189: 34214,
                37190: 35438,
                37191: 36046,
                37192: 36341,
                37193: 36984,
                37194: 36983,
                37195: 37549,
                37196: 37521,
                37197: 38275,
                37198: 39854,
                37199: 21069,
                37200: 21892,
                37201: 28472,
                37202: 28982,
                37203: 20840,
                37204: 31109,
                37205: 32341,
                37206: 33203,
                37207: 31950,
                37208: 22092,
                37209: 22609,
                37210: 23720,
                37211: 25514,
                37212: 26366,
                37213: 26365,
                37214: 26970,
                37215: 29401,
                37216: 30095,
                37217: 30094,
                37218: 30990,
                37219: 31062,
                37220: 31199,
                37221: 31895,
                37222: 32032,
                37223: 32068,
                37224: 34311,
                37225: 35380,
                37226: 38459,
                37227: 36961,
                37228: 40736,
                37229: 20711,
                37230: 21109,
                37231: 21452,
                37232: 21474,
                37233: 20489,
                37234: 21930,
                37235: 22766,
                37236: 22863,
                37237: 29245,
                37238: 23435,
                37239: 23652,
                37240: 21277,
                37241: 24803,
                37242: 24819,
                37243: 25436,
                37244: 25475,
                37245: 25407,
                37246: 25531,
                37248: 25805,
                37249: 26089,
                37250: 26361,
                37251: 24035,
                37252: 27085,
                37253: 27133,
                37254: 28437,
                37255: 29157,
                37256: 20105,
                37257: 30185,
                37258: 30456,
                37259: 31379,
                37260: 31967,
                37261: 32207,
                37262: 32156,
                37263: 32865,
                37264: 33609,
                37265: 33624,
                37266: 33900,
                37267: 33980,
                37268: 34299,
                37269: 35013,
                37270: 36208,
                37271: 36865,
                37272: 36973,
                37273: 37783,
                37274: 38684,
                37275: 39442,
                37276: 20687,
                37277: 22679,
                37278: 24974,
                37279: 33235,
                37280: 34101,
                37281: 36104,
                37282: 36896,
                37283: 20419,
                37284: 20596,
                37285: 21063,
                37286: 21363,
                37287: 24687,
                37288: 25417,
                37289: 26463,
                37290: 28204,
                37291: 36275,
                37292: 36895,
                37293: 20439,
                37294: 23646,
                37295: 36042,
                37296: 26063,
                37297: 32154,
                37298: 21330,
                37299: 34966,
                37300: 20854,
                37301: 25539,
                37302: 23384,
                37303: 23403,
                37304: 23562,
                37305: 25613,
                37306: 26449,
                37307: 36956,
                37308: 20182,
                37309: 22810,
                37310: 22826,
                37311: 27760,
                37312: 35409,
                37313: 21822,
                37314: 22549,
                37315: 22949,
                37316: 24816,
                37317: 25171,
                37318: 26561,
                37319: 33333,
                37320: 26965,
                37321: 38464,
                37322: 39364,
                37323: 39464,
                37324: 20307,
                37325: 22534,
                37326: 23550,
                37327: 32784,
                37328: 23729,
                37329: 24111,
                37330: 24453,
                37331: 24608,
                37332: 24907,
                37333: 25140,
                37334: 26367,
                37335: 27888,
                37336: 28382,
                37337: 32974,
                37338: 33151,
                37339: 33492,
                37340: 34955,
                37341: 36024,
                37342: 36864,
                37343: 36910,
                37344: 38538,
                37345: 40667,
                37346: 39899,
                37347: 20195,
                37348: 21488,
                37349: 22823,
                37350: 31532,
                37351: 37261,
                37352: 38988,
                37353: 40441,
                37354: 28381,
                37355: 28711,
                37356: 21331,
                37357: 21828,
                37358: 23429,
                37359: 25176,
                37360: 25246,
                37361: 25299,
                37362: 27810,
                37363: 28655,
                37364: 29730,
                37365: 35351,
                37366: 37944,
                37367: 28609,
                37368: 35582,
                37369: 33592,
                37370: 20967,
                37371: 34552,
                37372: 21482,
                37440: 21481,
                37441: 20294,
                37442: 36948,
                37443: 36784,
                37444: 22890,
                37445: 33073,
                37446: 24061,
                37447: 31466,
                37448: 36799,
                37449: 26842,
                37450: 35895,
                37451: 29432,
                37452: 40008,
                37453: 27197,
                37454: 35504,
                37455: 20025,
                37456: 21336,
                37457: 22022,
                37458: 22374,
                37459: 25285,
                37460: 25506,
                37461: 26086,
                37462: 27470,
                37463: 28129,
                37464: 28251,
                37465: 28845,
                37466: 30701,
                37467: 31471,
                37468: 31658,
                37469: 32187,
                37470: 32829,
                37471: 32966,
                37472: 34507,
                37473: 35477,
                37474: 37723,
                37475: 22243,
                37476: 22727,
                37477: 24382,
                37478: 26029,
                37479: 26262,
                37480: 27264,
                37481: 27573,
                37482: 30007,
                37483: 35527,
                37484: 20516,
                37485: 30693,
                37486: 22320,
                37487: 24347,
                37488: 24677,
                37489: 26234,
                37490: 27744,
                37491: 30196,
                37492: 31258,
                37493: 32622,
                37494: 33268,
                37495: 34584,
                37496: 36933,
                37497: 39347,
                37498: 31689,
                37499: 30044,
                37500: 31481,
                37501: 31569,
                37502: 33988,
                37504: 36880,
                37505: 31209,
                37506: 31378,
                37507: 33590,
                37508: 23265,
                37509: 30528,
                37510: 20013,
                37511: 20210,
                37512: 23449,
                37513: 24544,
                37514: 25277,
                37515: 26172,
                37516: 26609,
                37517: 27880,
                37518: 34411,
                37519: 34935,
                37520: 35387,
                37521: 37198,
                37522: 37619,
                37523: 39376,
                37524: 27159,
                37525: 28710,
                37526: 29482,
                37527: 33511,
                37528: 33879,
                37529: 36015,
                37530: 19969,
                37531: 20806,
                37532: 20939,
                37533: 21899,
                37534: 23541,
                37535: 24086,
                37536: 24115,
                37537: 24193,
                37538: 24340,
                37539: 24373,
                37540: 24427,
                37541: 24500,
                37542: 25074,
                37543: 25361,
                37544: 26274,
                37545: 26397,
                37546: 28526,
                37547: 29266,
                37548: 30010,
                37549: 30522,
                37550: 32884,
                37551: 33081,
                37552: 33144,
                37553: 34678,
                37554: 35519,
                37555: 35548,
                37556: 36229,
                37557: 36339,
                37558: 37530,
                37559: 38263,
                37560: 38914,
                37561: 40165,
                37562: 21189,
                37563: 25431,
                37564: 30452,
                37565: 26389,
                37566: 27784,
                37567: 29645,
                37568: 36035,
                37569: 37806,
                37570: 38515,
                37571: 27941,
                37572: 22684,
                37573: 26894,
                37574: 27084,
                37575: 36861,
                37576: 37786,
                37577: 30171,
                37578: 36890,
                37579: 22618,
                37580: 26626,
                37581: 25524,
                37582: 27131,
                37583: 20291,
                37584: 28460,
                37585: 26584,
                37586: 36795,
                37587: 34086,
                37588: 32180,
                37589: 37716,
                37590: 26943,
                37591: 28528,
                37592: 22378,
                37593: 22775,
                37594: 23340,
                37595: 32044,
                37596: 29226,
                37597: 21514,
                37598: 37347,
                37599: 40372,
                37600: 20141,
                37601: 20302,
                37602: 20572,
                37603: 20597,
                37604: 21059,
                37605: 35998,
                37606: 21576,
                37607: 22564,
                37608: 23450,
                37609: 24093,
                37610: 24213,
                37611: 24237,
                37612: 24311,
                37613: 24351,
                37614: 24716,
                37615: 25269,
                37616: 25402,
                37617: 25552,
                37618: 26799,
                37619: 27712,
                37620: 30855,
                37621: 31118,
                37622: 31243,
                37623: 32224,
                37624: 33351,
                37625: 35330,
                37626: 35558,
                37627: 36420,
                37628: 36883,
                37696: 37048,
                37697: 37165,
                37698: 37336,
                37699: 40718,
                37700: 27877,
                37701: 25688,
                37702: 25826,
                37703: 25973,
                37704: 28404,
                37705: 30340,
                37706: 31515,
                37707: 36969,
                37708: 37841,
                37709: 28346,
                37710: 21746,
                37711: 24505,
                37712: 25764,
                37713: 36685,
                37714: 36845,
                37715: 37444,
                37716: 20856,
                37717: 22635,
                37718: 22825,
                37719: 23637,
                37720: 24215,
                37721: 28155,
                37722: 32399,
                37723: 29980,
                37724: 36028,
                37725: 36578,
                37726: 39003,
                37727: 28857,
                37728: 20253,
                37729: 27583,
                37730: 28593,
                37731: 3e4,
                37732: 38651,
                37733: 20814,
                37734: 21520,
                37735: 22581,
                37736: 22615,
                37737: 22956,
                37738: 23648,
                37739: 24466,
                37740: 26007,
                37741: 26460,
                37742: 28193,
                37743: 30331,
                37744: 33759,
                37745: 36077,
                37746: 36884,
                37747: 37117,
                37748: 37709,
                37749: 30757,
                37750: 30778,
                37751: 21162,
                37752: 24230,
                37753: 22303,
                37754: 22900,
                37755: 24594,
                37756: 20498,
                37757: 20826,
                37758: 20908,
                37760: 20941,
                37761: 20992,
                37762: 21776,
                37763: 22612,
                37764: 22616,
                37765: 22871,
                37766: 23445,
                37767: 23798,
                37768: 23947,
                37769: 24764,
                37770: 25237,
                37771: 25645,
                37772: 26481,
                37773: 26691,
                37774: 26812,
                37775: 26847,
                37776: 30423,
                37777: 28120,
                37778: 28271,
                37779: 28059,
                37780: 28783,
                37781: 29128,
                37782: 24403,
                37783: 30168,
                37784: 31095,
                37785: 31561,
                37786: 31572,
                37787: 31570,
                37788: 31958,
                37789: 32113,
                37790: 21040,
                37791: 33891,
                37792: 34153,
                37793: 34276,
                37794: 35342,
                37795: 35588,
                37796: 35910,
                37797: 36367,
                37798: 36867,
                37799: 36879,
                37800: 37913,
                37801: 38518,
                37802: 38957,
                37803: 39472,
                37804: 38360,
                37805: 20685,
                37806: 21205,
                37807: 21516,
                37808: 22530,
                37809: 23566,
                37810: 24999,
                37811: 25758,
                37812: 27934,
                37813: 30643,
                37814: 31461,
                37815: 33012,
                37816: 33796,
                37817: 36947,
                37818: 37509,
                37819: 23776,
                37820: 40199,
                37821: 21311,
                37822: 24471,
                37823: 24499,
                37824: 28060,
                37825: 29305,
                37826: 30563,
                37827: 31167,
                37828: 31716,
                37829: 27602,
                37830: 29420,
                37831: 35501,
                37832: 26627,
                37833: 27233,
                37834: 20984,
                37835: 31361,
                37836: 26932,
                37837: 23626,
                37838: 40182,
                37839: 33515,
                37840: 23493,
                37841: 37193,
                37842: 28702,
                37843: 22136,
                37844: 23663,
                37845: 24775,
                37846: 25958,
                37847: 27788,
                37848: 35930,
                37849: 36929,
                37850: 38931,
                37851: 21585,
                37852: 26311,
                37853: 37389,
                37854: 22856,
                37855: 37027,
                37856: 20869,
                37857: 20045,
                37858: 20970,
                37859: 34201,
                37860: 35598,
                37861: 28760,
                37862: 25466,
                37863: 37707,
                37864: 26978,
                37865: 39348,
                37866: 32260,
                37867: 30071,
                37868: 21335,
                37869: 26976,
                37870: 36575,
                37871: 38627,
                37872: 27741,
                37873: 20108,
                37874: 23612,
                37875: 24336,
                37876: 36841,
                37877: 21250,
                37878: 36049,
                37879: 32905,
                37880: 34425,
                37881: 24319,
                37882: 26085,
                37883: 20083,
                37884: 20837,
                37952: 22914,
                37953: 23615,
                37954: 38894,
                37955: 20219,
                37956: 22922,
                37957: 24525,
                37958: 35469,
                37959: 28641,
                37960: 31152,
                37961: 31074,
                37962: 23527,
                37963: 33905,
                37964: 29483,
                37965: 29105,
                37966: 24180,
                37967: 24565,
                37968: 25467,
                37969: 25754,
                37970: 29123,
                37971: 31896,
                37972: 20035,
                37973: 24316,
                37974: 20043,
                37975: 22492,
                37976: 22178,
                37977: 24745,
                37978: 28611,
                37979: 32013,
                37980: 33021,
                37981: 33075,
                37982: 33215,
                37983: 36786,
                37984: 35223,
                37985: 34468,
                37986: 24052,
                37987: 25226,
                37988: 25773,
                37989: 35207,
                37990: 26487,
                37991: 27874,
                37992: 27966,
                37993: 29750,
                37994: 30772,
                37995: 23110,
                37996: 32629,
                37997: 33453,
                37998: 39340,
                37999: 20467,
                38e3: 24259,
                38001: 25309,
                38002: 25490,
                38003: 25943,
                38004: 26479,
                38005: 30403,
                38006: 29260,
                38007: 32972,
                38008: 32954,
                38009: 36649,
                38010: 37197,
                38011: 20493,
                38012: 22521,
                38013: 23186,
                38014: 26757,
                38016: 26995,
                38017: 29028,
                38018: 29437,
                38019: 36023,
                38020: 22770,
                38021: 36064,
                38022: 38506,
                38023: 36889,
                38024: 34687,
                38025: 31204,
                38026: 30695,
                38027: 33833,
                38028: 20271,
                38029: 21093,
                38030: 21338,
                38031: 25293,
                38032: 26575,
                38033: 27850,
                38034: 30333,
                38035: 31636,
                38036: 31893,
                38037: 33334,
                38038: 34180,
                38039: 36843,
                38040: 26333,
                38041: 28448,
                38042: 29190,
                38043: 32283,
                38044: 33707,
                38045: 39361,
                38046: 40614,
                38047: 20989,
                38048: 31665,
                38049: 30834,
                38050: 31672,
                38051: 32903,
                38052: 31560,
                38053: 27368,
                38054: 24161,
                38055: 32908,
                38056: 30033,
                38057: 30048,
                38058: 20843,
                38059: 37474,
                38060: 28300,
                38061: 30330,
                38062: 37271,
                38063: 39658,
                38064: 20240,
                38065: 32624,
                38066: 25244,
                38067: 31567,
                38068: 38309,
                38069: 40169,
                38070: 22138,
                38071: 22617,
                38072: 34532,
                38073: 38588,
                38074: 20276,
                38075: 21028,
                38076: 21322,
                38077: 21453,
                38078: 21467,
                38079: 24070,
                38080: 25644,
                38081: 26001,
                38082: 26495,
                38083: 27710,
                38084: 27726,
                38085: 29256,
                38086: 29359,
                38087: 29677,
                38088: 30036,
                38089: 32321,
                38090: 33324,
                38091: 34281,
                38092: 36009,
                38093: 31684,
                38094: 37318,
                38095: 29033,
                38096: 38930,
                38097: 39151,
                38098: 25405,
                38099: 26217,
                38100: 30058,
                38101: 30436,
                38102: 30928,
                38103: 34115,
                38104: 34542,
                38105: 21290,
                38106: 21329,
                38107: 21542,
                38108: 22915,
                38109: 24199,
                38110: 24444,
                38111: 24754,
                38112: 25161,
                38113: 25209,
                38114: 25259,
                38115: 26e3,
                38116: 27604,
                38117: 27852,
                38118: 30130,
                38119: 30382,
                38120: 30865,
                38121: 31192,
                38122: 32203,
                38123: 32631,
                38124: 32933,
                38125: 34987,
                38126: 35513,
                38127: 36027,
                38128: 36991,
                38129: 38750,
                38130: 39131,
                38131: 27147,
                38132: 31800,
                38133: 20633,
                38134: 23614,
                38135: 24494,
                38136: 26503,
                38137: 27608,
                38138: 29749,
                38139: 30473,
                38140: 32654,
                38208: 40763,
                38209: 26570,
                38210: 31255,
                38211: 21305,
                38212: 30091,
                38213: 39661,
                38214: 24422,
                38215: 33181,
                38216: 33777,
                38217: 32920,
                38218: 24380,
                38219: 24517,
                38220: 30050,
                38221: 31558,
                38222: 36924,
                38223: 26727,
                38224: 23019,
                38225: 23195,
                38226: 32016,
                38227: 30334,
                38228: 35628,
                38229: 20469,
                38230: 24426,
                38231: 27161,
                38232: 27703,
                38233: 28418,
                38234: 29922,
                38235: 31080,
                38236: 34920,
                38237: 35413,
                38238: 35961,
                38239: 24287,
                38240: 25551,
                38241: 30149,
                38242: 31186,
                38243: 33495,
                38244: 37672,
                38245: 37618,
                38246: 33948,
                38247: 34541,
                38248: 39981,
                38249: 21697,
                38250: 24428,
                38251: 25996,
                38252: 27996,
                38253: 28693,
                38254: 36007,
                38255: 36051,
                38256: 38971,
                38257: 25935,
                38258: 29942,
                38259: 19981,
                38260: 20184,
                38261: 22496,
                38262: 22827,
                38263: 23142,
                38264: 23500,
                38265: 20904,
                38266: 24067,
                38267: 24220,
                38268: 24598,
                38269: 25206,
                38270: 25975,
                38272: 26023,
                38273: 26222,
                38274: 28014,
                38275: 29238,
                38276: 31526,
                38277: 33104,
                38278: 33178,
                38279: 33433,
                38280: 35676,
                38281: 36e3,
                38282: 36070,
                38283: 36212,
                38284: 38428,
                38285: 38468,
                38286: 20398,
                38287: 25771,
                38288: 27494,
                38289: 33310,
                38290: 33889,
                38291: 34154,
                38292: 37096,
                38293: 23553,
                38294: 26963,
                38295: 39080,
                38296: 33914,
                38297: 34135,
                38298: 20239,
                38299: 21103,
                38300: 24489,
                38301: 24133,
                38302: 26381,
                38303: 31119,
                38304: 33145,
                38305: 35079,
                38306: 35206,
                38307: 28149,
                38308: 24343,
                38309: 25173,
                38310: 27832,
                38311: 20175,
                38312: 29289,
                38313: 39826,
                38314: 20998,
                38315: 21563,
                38316: 22132,
                38317: 22707,
                38318: 24996,
                38319: 25198,
                38320: 28954,
                38321: 22894,
                38322: 31881,
                38323: 31966,
                38324: 32027,
                38325: 38640,
                38326: 25991,
                38327: 32862,
                38328: 19993,
                38329: 20341,
                38330: 20853,
                38331: 22592,
                38332: 24163,
                38333: 24179,
                38334: 24330,
                38335: 26564,
                38336: 20006,
                38337: 34109,
                38338: 38281,
                38339: 38491,
                38340: 31859,
                38341: 38913,
                38342: 20731,
                38343: 22721,
                38344: 30294,
                38345: 30887,
                38346: 21029,
                38347: 30629,
                38348: 34065,
                38349: 31622,
                38350: 20559,
                38351: 22793,
                38352: 29255,
                38353: 31687,
                38354: 32232,
                38355: 36794,
                38356: 36820,
                38357: 36941,
                38358: 20415,
                38359: 21193,
                38360: 23081,
                38361: 24321,
                38362: 38829,
                38363: 20445,
                38364: 33303,
                38365: 37610,
                38366: 22275,
                38367: 25429,
                38368: 27497,
                38369: 29995,
                38370: 35036,
                38371: 36628,
                38372: 31298,
                38373: 21215,
                38374: 22675,
                38375: 24917,
                38376: 25098,
                38377: 26286,
                38378: 27597,
                38379: 31807,
                38380: 33769,
                38381: 20515,
                38382: 20472,
                38383: 21253,
                38384: 21574,
                38385: 22577,
                38386: 22857,
                38387: 23453,
                38388: 23792,
                38389: 23791,
                38390: 23849,
                38391: 24214,
                38392: 25265,
                38393: 25447,
                38394: 25918,
                38395: 26041,
                38396: 26379,
                38464: 27861,
                38465: 27873,
                38466: 28921,
                38467: 30770,
                38468: 32299,
                38469: 32990,
                38470: 33459,
                38471: 33804,
                38472: 34028,
                38473: 34562,
                38474: 35090,
                38475: 35370,
                38476: 35914,
                38477: 37030,
                38478: 37586,
                38479: 39165,
                38480: 40179,
                38481: 40300,
                38482: 20047,
                38483: 20129,
                38484: 20621,
                38485: 21078,
                38486: 22346,
                38487: 22952,
                38488: 24125,
                38489: 24536,
                38490: 24537,
                38491: 25151,
                38492: 26292,
                38493: 26395,
                38494: 26576,
                38495: 26834,
                38496: 20882,
                38497: 32033,
                38498: 32938,
                38499: 33192,
                38500: 35584,
                38501: 35980,
                38502: 36031,
                38503: 37502,
                38504: 38450,
                38505: 21536,
                38506: 38956,
                38507: 21271,
                38508: 20693,
                38509: 21340,
                38510: 22696,
                38511: 25778,
                38512: 26420,
                38513: 29287,
                38514: 30566,
                38515: 31302,
                38516: 37350,
                38517: 21187,
                38518: 27809,
                38519: 27526,
                38520: 22528,
                38521: 24140,
                38522: 22868,
                38523: 26412,
                38524: 32763,
                38525: 20961,
                38526: 30406,
                38528: 25705,
                38529: 30952,
                38530: 39764,
                38531: 40635,
                38532: 22475,
                38533: 22969,
                38534: 26151,
                38535: 26522,
                38536: 27598,
                38537: 21737,
                38538: 27097,
                38539: 24149,
                38540: 33180,
                38541: 26517,
                38542: 39850,
                38543: 26622,
                38544: 40018,
                38545: 26717,
                38546: 20134,
                38547: 20451,
                38548: 21448,
                38549: 25273,
                38550: 26411,
                38551: 27819,
                38552: 36804,
                38553: 20397,
                38554: 32365,
                38555: 40639,
                38556: 19975,
                38557: 24930,
                38558: 28288,
                38559: 28459,
                38560: 34067,
                38561: 21619,
                38562: 26410,
                38563: 39749,
                38564: 24051,
                38565: 31637,
                38566: 23724,
                38567: 23494,
                38568: 34588,
                38569: 28234,
                38570: 34001,
                38571: 31252,
                38572: 33032,
                38573: 22937,
                38574: 31885,
                38575: 27665,
                38576: 30496,
                38577: 21209,
                38578: 22818,
                38579: 28961,
                38580: 29279,
                38581: 30683,
                38582: 38695,
                38583: 40289,
                38584: 26891,
                38585: 23167,
                38586: 23064,
                38587: 20901,
                38588: 21517,
                38589: 21629,
                38590: 26126,
                38591: 30431,
                38592: 36855,
                38593: 37528,
                38594: 40180,
                38595: 23018,
                38596: 29277,
                38597: 28357,
                38598: 20813,
                38599: 26825,
                38600: 32191,
                38601: 32236,
                38602: 38754,
                38603: 40634,
                38604: 25720,
                38605: 27169,
                38606: 33538,
                38607: 22916,
                38608: 23391,
                38609: 27611,
                38610: 29467,
                38611: 30450,
                38612: 32178,
                38613: 32791,
                38614: 33945,
                38615: 20786,
                38616: 26408,
                38617: 40665,
                38618: 30446,
                38619: 26466,
                38620: 21247,
                38621: 39173,
                38622: 23588,
                38623: 25147,
                38624: 31870,
                38625: 36016,
                38626: 21839,
                38627: 24758,
                38628: 32011,
                38629: 38272,
                38630: 21249,
                38631: 20063,
                38632: 20918,
                38633: 22812,
                38634: 29242,
                38635: 32822,
                38636: 37326,
                38637: 24357,
                38638: 30690,
                38639: 21380,
                38640: 24441,
                38641: 32004,
                38642: 34220,
                38643: 35379,
                38644: 36493,
                38645: 38742,
                38646: 26611,
                38647: 34222,
                38648: 37971,
                38649: 24841,
                38650: 24840,
                38651: 27833,
                38652: 30290,
                38720: 35565,
                38721: 36664,
                38722: 21807,
                38723: 20305,
                38724: 20778,
                38725: 21191,
                38726: 21451,
                38727: 23461,
                38728: 24189,
                38729: 24736,
                38730: 24962,
                38731: 25558,
                38732: 26377,
                38733: 26586,
                38734: 28263,
                38735: 28044,
                38736: 29494,
                38737: 29495,
                38738: 30001,
                38739: 31056,
                38740: 35029,
                38741: 35480,
                38742: 36938,
                38743: 37009,
                38744: 37109,
                38745: 38596,
                38746: 34701,
                38747: 22805,
                38748: 20104,
                38749: 20313,
                38750: 19982,
                38751: 35465,
                38752: 36671,
                38753: 38928,
                38754: 20653,
                38755: 24188,
                38756: 22934,
                38757: 23481,
                38758: 24248,
                38759: 25562,
                38760: 25594,
                38761: 25793,
                38762: 26332,
                38763: 26954,
                38764: 27096,
                38765: 27915,
                38766: 28342,
                38767: 29076,
                38768: 29992,
                38769: 31407,
                38770: 32650,
                38771: 32768,
                38772: 33865,
                38773: 33993,
                38774: 35201,
                38775: 35617,
                38776: 36362,
                38777: 36965,
                38778: 38525,
                38779: 39178,
                38780: 24958,
                38781: 25233,
                38782: 27442,
                38784: 27779,
                38785: 28020,
                38786: 32716,
                38787: 32764,
                38788: 28096,
                38789: 32645,
                38790: 34746,
                38791: 35064,
                38792: 26469,
                38793: 33713,
                38794: 38972,
                38795: 38647,
                38796: 27931,
                38797: 32097,
                38798: 33853,
                38799: 37226,
                38800: 20081,
                38801: 21365,
                38802: 23888,
                38803: 27396,
                38804: 28651,
                38805: 34253,
                38806: 34349,
                38807: 35239,
                38808: 21033,
                38809: 21519,
                38810: 23653,
                38811: 26446,
                38812: 26792,
                38813: 29702,
                38814: 29827,
                38815: 30178,
                38816: 35023,
                38817: 35041,
                38818: 37324,
                38819: 38626,
                38820: 38520,
                38821: 24459,
                38822: 29575,
                38823: 31435,
                38824: 33870,
                38825: 25504,
                38826: 30053,
                38827: 21129,
                38828: 27969,
                38829: 28316,
                38830: 29705,
                38831: 30041,
                38832: 30827,
                38833: 31890,
                38834: 38534,
                38835: 31452,
                38836: 40845,
                38837: 20406,
                38838: 24942,
                38839: 26053,
                38840: 34396,
                38841: 20102,
                38842: 20142,
                38843: 20698,
                38844: 20001,
                38845: 20940,
                38846: 23534,
                38847: 26009,
                38848: 26753,
                38849: 28092,
                38850: 29471,
                38851: 30274,
                38852: 30637,
                38853: 31260,
                38854: 31975,
                38855: 33391,
                38856: 35538,
                38857: 36988,
                38858: 37327,
                38859: 38517,
                38860: 38936,
                38861: 21147,
                38862: 32209,
                38863: 20523,
                38864: 21400,
                38865: 26519,
                38866: 28107,
                38867: 29136,
                38868: 29747,
                38869: 33256,
                38870: 36650,
                38871: 38563,
                38872: 40023,
                38873: 40607,
                38874: 29792,
                38875: 22593,
                38876: 28057,
                38877: 32047,
                38878: 39006,
                38879: 20196,
                38880: 20278,
                38881: 20363,
                38882: 20919,
                38883: 21169,
                38884: 23994,
                38885: 24604,
                38886: 29618,
                38887: 31036,
                38888: 33491,
                38889: 37428,
                38890: 38583,
                38891: 38646,
                38892: 38666,
                38893: 40599,
                38894: 40802,
                38895: 26278,
                38896: 27508,
                38897: 21015,
                38898: 21155,
                38899: 28872,
                38900: 35010,
                38901: 24265,
                38902: 24651,
                38903: 24976,
                38904: 28451,
                38905: 29001,
                38906: 31806,
                38907: 32244,
                38908: 32879,
                38976: 34030,
                38977: 36899,
                38978: 37676,
                38979: 21570,
                38980: 39791,
                38981: 27347,
                38982: 28809,
                38983: 36034,
                38984: 36335,
                38985: 38706,
                38986: 21172,
                38987: 23105,
                38988: 24266,
                38989: 24324,
                38990: 26391,
                38991: 27004,
                38992: 27028,
                38993: 28010,
                38994: 28431,
                38995: 29282,
                38996: 29436,
                38997: 31725,
                38998: 32769,
                38999: 32894,
                39e3: 34635,
                39001: 37070,
                39002: 20845,
                39003: 40595,
                39004: 31108,
                39005: 32907,
                39006: 37682,
                39007: 35542,
                39008: 20525,
                39009: 21644,
                39010: 35441,
                39011: 27498,
                39012: 36036,
                39013: 33031,
                39014: 24785,
                39015: 26528,
                39016: 40434,
                39017: 20121,
                39018: 20120,
                39019: 39952,
                39020: 35435,
                39021: 34241,
                39022: 34152,
                39023: 26880,
                39024: 28286,
                39025: 30871,
                39026: 33109,
                39071: 24332,
                39072: 19984,
                39073: 19989,
                39074: 20010,
                39075: 20017,
                39076: 20022,
                39077: 20028,
                39078: 20031,
                39079: 20034,
                39080: 20054,
                39081: 20056,
                39082: 20098,
                39083: 20101,
                39084: 35947,
                39085: 20106,
                39086: 33298,
                39087: 24333,
                39088: 20110,
                39089: 20126,
                39090: 20127,
                39091: 20128,
                39092: 20130,
                39093: 20144,
                39094: 20147,
                39095: 20150,
                39096: 20174,
                39097: 20173,
                39098: 20164,
                39099: 20166,
                39100: 20162,
                39101: 20183,
                39102: 20190,
                39103: 20205,
                39104: 20191,
                39105: 20215,
                39106: 20233,
                39107: 20314,
                39108: 20272,
                39109: 20315,
                39110: 20317,
                39111: 20311,
                39112: 20295,
                39113: 20342,
                39114: 20360,
                39115: 20367,
                39116: 20376,
                39117: 20347,
                39118: 20329,
                39119: 20336,
                39120: 20369,
                39121: 20335,
                39122: 20358,
                39123: 20374,
                39124: 20760,
                39125: 20436,
                39126: 20447,
                39127: 20430,
                39128: 20440,
                39129: 20443,
                39130: 20433,
                39131: 20442,
                39132: 20432,
                39133: 20452,
                39134: 20453,
                39135: 20506,
                39136: 20520,
                39137: 20500,
                39138: 20522,
                39139: 20517,
                39140: 20485,
                39141: 20252,
                39142: 20470,
                39143: 20513,
                39144: 20521,
                39145: 20524,
                39146: 20478,
                39147: 20463,
                39148: 20497,
                39149: 20486,
                39150: 20547,
                39151: 20551,
                39152: 26371,
                39153: 20565,
                39154: 20560,
                39155: 20552,
                39156: 20570,
                39157: 20566,
                39158: 20588,
                39159: 20600,
                39160: 20608,
                39161: 20634,
                39162: 20613,
                39163: 20660,
                39164: 20658,
                39232: 20681,
                39233: 20682,
                39234: 20659,
                39235: 20674,
                39236: 20694,
                39237: 20702,
                39238: 20709,
                39239: 20717,
                39240: 20707,
                39241: 20718,
                39242: 20729,
                39243: 20725,
                39244: 20745,
                39245: 20737,
                39246: 20738,
                39247: 20758,
                39248: 20757,
                39249: 20756,
                39250: 20762,
                39251: 20769,
                39252: 20794,
                39253: 20791,
                39254: 20796,
                39255: 20795,
                39256: 20799,
                39257: 20800,
                39258: 20818,
                39259: 20812,
                39260: 20820,
                39261: 20834,
                39262: 31480,
                39263: 20841,
                39264: 20842,
                39265: 20846,
                39266: 20864,
                39267: 20866,
                39268: 22232,
                39269: 20876,
                39270: 20873,
                39271: 20879,
                39272: 20881,
                39273: 20883,
                39274: 20885,
                39275: 20886,
                39276: 20900,
                39277: 20902,
                39278: 20898,
                39279: 20905,
                39280: 20906,
                39281: 20907,
                39282: 20915,
                39283: 20913,
                39284: 20914,
                39285: 20912,
                39286: 20917,
                39287: 20925,
                39288: 20933,
                39289: 20937,
                39290: 20955,
                39291: 20960,
                39292: 34389,
                39293: 20969,
                39294: 20973,
                39296: 20976,
                39297: 20981,
                39298: 20990,
                39299: 20996,
                39300: 21003,
                39301: 21012,
                39302: 21006,
                39303: 21031,
                39304: 21034,
                39305: 21038,
                39306: 21043,
                39307: 21049,
                39308: 21071,
                39309: 21060,
                39310: 21067,
                39311: 21068,
                39312: 21086,
                39313: 21076,
                39314: 21098,
                39315: 21108,
                39316: 21097,
                39317: 21107,
                39318: 21119,
                39319: 21117,
                39320: 21133,
                39321: 21140,
                39322: 21138,
                39323: 21105,
                39324: 21128,
                39325: 21137,
                39326: 36776,
                39327: 36775,
                39328: 21164,
                39329: 21165,
                39330: 21180,
                39331: 21173,
                39332: 21185,
                39333: 21197,
                39334: 21207,
                39335: 21214,
                39336: 21219,
                39337: 21222,
                39338: 39149,
                39339: 21216,
                39340: 21235,
                39341: 21237,
                39342: 21240,
                39343: 21241,
                39344: 21254,
                39345: 21256,
                39346: 30008,
                39347: 21261,
                39348: 21264,
                39349: 21263,
                39350: 21269,
                39351: 21274,
                39352: 21283,
                39353: 21295,
                39354: 21297,
                39355: 21299,
                39356: 21304,
                39357: 21312,
                39358: 21318,
                39359: 21317,
                39360: 19991,
                39361: 21321,
                39362: 21325,
                39363: 20950,
                39364: 21342,
                39365: 21353,
                39366: 21358,
                39367: 22808,
                39368: 21371,
                39369: 21367,
                39370: 21378,
                39371: 21398,
                39372: 21408,
                39373: 21414,
                39374: 21413,
                39375: 21422,
                39376: 21424,
                39377: 21430,
                39378: 21443,
                39379: 31762,
                39380: 38617,
                39381: 21471,
                39382: 26364,
                39383: 29166,
                39384: 21486,
                39385: 21480,
                39386: 21485,
                39387: 21498,
                39388: 21505,
                39389: 21565,
                39390: 21568,
                39391: 21548,
                39392: 21549,
                39393: 21564,
                39394: 21550,
                39395: 21558,
                39396: 21545,
                39397: 21533,
                39398: 21582,
                39399: 21647,
                39400: 21621,
                39401: 21646,
                39402: 21599,
                39403: 21617,
                39404: 21623,
                39405: 21616,
                39406: 21650,
                39407: 21627,
                39408: 21632,
                39409: 21622,
                39410: 21636,
                39411: 21648,
                39412: 21638,
                39413: 21703,
                39414: 21666,
                39415: 21688,
                39416: 21669,
                39417: 21676,
                39418: 21700,
                39419: 21704,
                39420: 21672,
                39488: 21675,
                39489: 21698,
                39490: 21668,
                39491: 21694,
                39492: 21692,
                39493: 21720,
                39494: 21733,
                39495: 21734,
                39496: 21775,
                39497: 21780,
                39498: 21757,
                39499: 21742,
                39500: 21741,
                39501: 21754,
                39502: 21730,
                39503: 21817,
                39504: 21824,
                39505: 21859,
                39506: 21836,
                39507: 21806,
                39508: 21852,
                39509: 21829,
                39510: 21846,
                39511: 21847,
                39512: 21816,
                39513: 21811,
                39514: 21853,
                39515: 21913,
                39516: 21888,
                39517: 21679,
                39518: 21898,
                39519: 21919,
                39520: 21883,
                39521: 21886,
                39522: 21912,
                39523: 21918,
                39524: 21934,
                39525: 21884,
                39526: 21891,
                39527: 21929,
                39528: 21895,
                39529: 21928,
                39530: 21978,
                39531: 21957,
                39532: 21983,
                39533: 21956,
                39534: 21980,
                39535: 21988,
                39536: 21972,
                39537: 22036,
                39538: 22007,
                39539: 22038,
                39540: 22014,
                39541: 22013,
                39542: 22043,
                39543: 22009,
                39544: 22094,
                39545: 22096,
                39546: 29151,
                39547: 22068,
                39548: 22070,
                39549: 22066,
                39550: 22072,
                39552: 22123,
                39553: 22116,
                39554: 22063,
                39555: 22124,
                39556: 22122,
                39557: 22150,
                39558: 22144,
                39559: 22154,
                39560: 22176,
                39561: 22164,
                39562: 22159,
                39563: 22181,
                39564: 22190,
                39565: 22198,
                39566: 22196,
                39567: 22210,
                39568: 22204,
                39569: 22209,
                39570: 22211,
                39571: 22208,
                39572: 22216,
                39573: 22222,
                39574: 22225,
                39575: 22227,
                39576: 22231,
                39577: 22254,
                39578: 22265,
                39579: 22272,
                39580: 22271,
                39581: 22276,
                39582: 22281,
                39583: 22280,
                39584: 22283,
                39585: 22285,
                39586: 22291,
                39587: 22296,
                39588: 22294,
                39589: 21959,
                39590: 22300,
                39591: 22310,
                39592: 22327,
                39593: 22328,
                39594: 22350,
                39595: 22331,
                39596: 22336,
                39597: 22351,
                39598: 22377,
                39599: 22464,
                39600: 22408,
                39601: 22369,
                39602: 22399,
                39603: 22409,
                39604: 22419,
                39605: 22432,
                39606: 22451,
                39607: 22436,
                39608: 22442,
                39609: 22448,
                39610: 22467,
                39611: 22470,
                39612: 22484,
                39613: 22482,
                39614: 22483,
                39615: 22538,
                39616: 22486,
                39617: 22499,
                39618: 22539,
                39619: 22553,
                39620: 22557,
                39621: 22642,
                39622: 22561,
                39623: 22626,
                39624: 22603,
                39625: 22640,
                39626: 27584,
                39627: 22610,
                39628: 22589,
                39629: 22649,
                39630: 22661,
                39631: 22713,
                39632: 22687,
                39633: 22699,
                39634: 22714,
                39635: 22750,
                39636: 22715,
                39637: 22712,
                39638: 22702,
                39639: 22725,
                39640: 22739,
                39641: 22737,
                39642: 22743,
                39643: 22745,
                39644: 22744,
                39645: 22757,
                39646: 22748,
                39647: 22756,
                39648: 22751,
                39649: 22767,
                39650: 22778,
                39651: 22777,
                39652: 22779,
                39653: 22780,
                39654: 22781,
                39655: 22786,
                39656: 22794,
                39657: 22800,
                39658: 22811,
                39659: 26790,
                39660: 22821,
                39661: 22828,
                39662: 22829,
                39663: 22834,
                39664: 22840,
                39665: 22846,
                39666: 31442,
                39667: 22869,
                39668: 22864,
                39669: 22862,
                39670: 22874,
                39671: 22872,
                39672: 22882,
                39673: 22880,
                39674: 22887,
                39675: 22892,
                39676: 22889,
                39744: 22904,
                39745: 22913,
                39746: 22941,
                39747: 20318,
                39748: 20395,
                39749: 22947,
                39750: 22962,
                39751: 22982,
                39752: 23016,
                39753: 23004,
                39754: 22925,
                39755: 23001,
                39756: 23002,
                39757: 23077,
                39758: 23071,
                39759: 23057,
                39760: 23068,
                39761: 23049,
                39762: 23066,
                39763: 23104,
                39764: 23148,
                39765: 23113,
                39766: 23093,
                39767: 23094,
                39768: 23138,
                39769: 23146,
                39770: 23194,
                39771: 23228,
                39772: 23230,
                39773: 23243,
                39774: 23234,
                39775: 23229,
                39776: 23267,
                39777: 23255,
                39778: 23270,
                39779: 23273,
                39780: 23254,
                39781: 23290,
                39782: 23291,
                39783: 23308,
                39784: 23307,
                39785: 23318,
                39786: 23346,
                39787: 23248,
                39788: 23338,
                39789: 23350,
                39790: 23358,
                39791: 23363,
                39792: 23365,
                39793: 23360,
                39794: 23377,
                39795: 23381,
                39796: 23386,
                39797: 23387,
                39798: 23397,
                39799: 23401,
                39800: 23408,
                39801: 23411,
                39802: 23413,
                39803: 23416,
                39804: 25992,
                39805: 23418,
                39806: 23424,
                39808: 23427,
                39809: 23462,
                39810: 23480,
                39811: 23491,
                39812: 23495,
                39813: 23497,
                39814: 23508,
                39815: 23504,
                39816: 23524,
                39817: 23526,
                39818: 23522,
                39819: 23518,
                39820: 23525,
                39821: 23531,
                39822: 23536,
                39823: 23542,
                39824: 23539,
                39825: 23557,
                39826: 23559,
                39827: 23560,
                39828: 23565,
                39829: 23571,
                39830: 23584,
                39831: 23586,
                39832: 23592,
                39833: 23608,
                39834: 23609,
                39835: 23617,
                39836: 23622,
                39837: 23630,
                39838: 23635,
                39839: 23632,
                39840: 23631,
                39841: 23409,
                39842: 23660,
                39843: 23662,
                39844: 20066,
                39845: 23670,
                39846: 23673,
                39847: 23692,
                39848: 23697,
                39849: 23700,
                39850: 22939,
                39851: 23723,
                39852: 23739,
                39853: 23734,
                39854: 23740,
                39855: 23735,
                39856: 23749,
                39857: 23742,
                39858: 23751,
                39859: 23769,
                39860: 23785,
                39861: 23805,
                39862: 23802,
                39863: 23789,
                39864: 23948,
                39865: 23786,
                39866: 23819,
                39867: 23829,
                39868: 23831,
                39869: 23900,
                39870: 23839,
                39871: 23835,
                39872: 23825,
                39873: 23828,
                39874: 23842,
                39875: 23834,
                39876: 23833,
                39877: 23832,
                39878: 23884,
                39879: 23890,
                39880: 23886,
                39881: 23883,
                39882: 23916,
                39883: 23923,
                39884: 23926,
                39885: 23943,
                39886: 23940,
                39887: 23938,
                39888: 23970,
                39889: 23965,
                39890: 23980,
                39891: 23982,
                39892: 23997,
                39893: 23952,
                39894: 23991,
                39895: 23996,
                39896: 24009,
                39897: 24013,
                39898: 24019,
                39899: 24018,
                39900: 24022,
                39901: 24027,
                39902: 24043,
                39903: 24050,
                39904: 24053,
                39905: 24075,
                39906: 24090,
                39907: 24089,
                39908: 24081,
                39909: 24091,
                39910: 24118,
                39911: 24119,
                39912: 24132,
                39913: 24131,
                39914: 24128,
                39915: 24142,
                39916: 24151,
                39917: 24148,
                39918: 24159,
                39919: 24162,
                39920: 24164,
                39921: 24135,
                39922: 24181,
                39923: 24182,
                39924: 24186,
                39925: 40636,
                39926: 24191,
                39927: 24224,
                39928: 24257,
                39929: 24258,
                39930: 24264,
                39931: 24272,
                39932: 24271,
                4e4: 24278,
                40001: 24291,
                40002: 24285,
                40003: 24282,
                40004: 24283,
                40005: 24290,
                40006: 24289,
                40007: 24296,
                40008: 24297,
                40009: 24300,
                40010: 24305,
                40011: 24307,
                40012: 24304,
                40013: 24308,
                40014: 24312,
                40015: 24318,
                40016: 24323,
                40017: 24329,
                40018: 24413,
                40019: 24412,
                40020: 24331,
                40021: 24337,
                40022: 24342,
                40023: 24361,
                40024: 24365,
                40025: 24376,
                40026: 24385,
                40027: 24392,
                40028: 24396,
                40029: 24398,
                40030: 24367,
                40031: 24401,
                40032: 24406,
                40033: 24407,
                40034: 24409,
                40035: 24417,
                40036: 24429,
                40037: 24435,
                40038: 24439,
                40039: 24451,
                40040: 24450,
                40041: 24447,
                40042: 24458,
                40043: 24456,
                40044: 24465,
                40045: 24455,
                40046: 24478,
                40047: 24473,
                40048: 24472,
                40049: 24480,
                40050: 24488,
                40051: 24493,
                40052: 24508,
                40053: 24534,
                40054: 24571,
                40055: 24548,
                40056: 24568,
                40057: 24561,
                40058: 24541,
                40059: 24755,
                40060: 24575,
                40061: 24609,
                40062: 24672,
                40064: 24601,
                40065: 24592,
                40066: 24617,
                40067: 24590,
                40068: 24625,
                40069: 24603,
                40070: 24597,
                40071: 24619,
                40072: 24614,
                40073: 24591,
                40074: 24634,
                40075: 24666,
                40076: 24641,
                40077: 24682,
                40078: 24695,
                40079: 24671,
                40080: 24650,
                40081: 24646,
                40082: 24653,
                40083: 24675,
                40084: 24643,
                40085: 24676,
                40086: 24642,
                40087: 24684,
                40088: 24683,
                40089: 24665,
                40090: 24705,
                40091: 24717,
                40092: 24807,
                40093: 24707,
                40094: 24730,
                40095: 24708,
                40096: 24731,
                40097: 24726,
                40098: 24727,
                40099: 24722,
                40100: 24743,
                40101: 24715,
                40102: 24801,
                40103: 24760,
                40104: 24800,
                40105: 24787,
                40106: 24756,
                40107: 24560,
                40108: 24765,
                40109: 24774,
                40110: 24757,
                40111: 24792,
                40112: 24909,
                40113: 24853,
                40114: 24838,
                40115: 24822,
                40116: 24823,
                40117: 24832,
                40118: 24820,
                40119: 24826,
                40120: 24835,
                40121: 24865,
                40122: 24827,
                40123: 24817,
                40124: 24845,
                40125: 24846,
                40126: 24903,
                40127: 24894,
                40128: 24872,
                40129: 24871,
                40130: 24906,
                40131: 24895,
                40132: 24892,
                40133: 24876,
                40134: 24884,
                40135: 24893,
                40136: 24898,
                40137: 24900,
                40138: 24947,
                40139: 24951,
                40140: 24920,
                40141: 24921,
                40142: 24922,
                40143: 24939,
                40144: 24948,
                40145: 24943,
                40146: 24933,
                40147: 24945,
                40148: 24927,
                40149: 24925,
                40150: 24915,
                40151: 24949,
                40152: 24985,
                40153: 24982,
                40154: 24967,
                40155: 25004,
                40156: 24980,
                40157: 24986,
                40158: 24970,
                40159: 24977,
                40160: 25003,
                40161: 25006,
                40162: 25036,
                40163: 25034,
                40164: 25033,
                40165: 25079,
                40166: 25032,
                40167: 25027,
                40168: 25030,
                40169: 25018,
                40170: 25035,
                40171: 32633,
                40172: 25037,
                40173: 25062,
                40174: 25059,
                40175: 25078,
                40176: 25082,
                40177: 25076,
                40178: 25087,
                40179: 25085,
                40180: 25084,
                40181: 25086,
                40182: 25088,
                40183: 25096,
                40184: 25097,
                40185: 25101,
                40186: 25100,
                40187: 25108,
                40188: 25115,
                40256: 25118,
                40257: 25121,
                40258: 25130,
                40259: 25134,
                40260: 25136,
                40261: 25138,
                40262: 25139,
                40263: 25153,
                40264: 25166,
                40265: 25182,
                40266: 25187,
                40267: 25179,
                40268: 25184,
                40269: 25192,
                40270: 25212,
                40271: 25218,
                40272: 25225,
                40273: 25214,
                40274: 25234,
                40275: 25235,
                40276: 25238,
                40277: 25300,
                40278: 25219,
                40279: 25236,
                40280: 25303,
                40281: 25297,
                40282: 25275,
                40283: 25295,
                40284: 25343,
                40285: 25286,
                40286: 25812,
                40287: 25288,
                40288: 25308,
                40289: 25292,
                40290: 25290,
                40291: 25282,
                40292: 25287,
                40293: 25243,
                40294: 25289,
                40295: 25356,
                40296: 25326,
                40297: 25329,
                40298: 25383,
                40299: 25346,
                40300: 25352,
                40301: 25327,
                40302: 25333,
                40303: 25424,
                40304: 25406,
                40305: 25421,
                40306: 25628,
                40307: 25423,
                40308: 25494,
                40309: 25486,
                40310: 25472,
                40311: 25515,
                40312: 25462,
                40313: 25507,
                40314: 25487,
                40315: 25481,
                40316: 25503,
                40317: 25525,
                40318: 25451,
                40320: 25449,
                40321: 25534,
                40322: 25577,
                40323: 25536,
                40324: 25542,
                40325: 25571,
                40326: 25545,
                40327: 25554,
                40328: 25590,
                40329: 25540,
                40330: 25622,
                40331: 25652,
                40332: 25606,
                40333: 25619,
                40334: 25638,
                40335: 25654,
                40336: 25885,
                40337: 25623,
                40338: 25640,
                40339: 25615,
                40340: 25703,
                40341: 25711,
                40342: 25718,
                40343: 25678,
                40344: 25898,
                40345: 25749,
                40346: 25747,
                40347: 25765,
                40348: 25769,
                40349: 25736,
                40350: 25788,
                40351: 25818,
                40352: 25810,
                40353: 25797,
                40354: 25799,
                40355: 25787,
                40356: 25816,
                40357: 25794,
                40358: 25841,
                40359: 25831,
                40360: 33289,
                40361: 25824,
                40362: 25825,
                40363: 25260,
                40364: 25827,
                40365: 25839,
                40366: 25900,
                40367: 25846,
                40368: 25844,
                40369: 25842,
                40370: 25850,
                40371: 25856,
                40372: 25853,
                40373: 25880,
                40374: 25884,
                40375: 25861,
                40376: 25892,
                40377: 25891,
                40378: 25899,
                40379: 25908,
                40380: 25909,
                40381: 25911,
                40382: 25910,
                40383: 25912,
                40384: 30027,
                40385: 25928,
                40386: 25942,
                40387: 25941,
                40388: 25933,
                40389: 25944,
                40390: 25950,
                40391: 25949,
                40392: 25970,
                40393: 25976,
                40394: 25986,
                40395: 25987,
                40396: 35722,
                40397: 26011,
                40398: 26015,
                40399: 26027,
                40400: 26039,
                40401: 26051,
                40402: 26054,
                40403: 26049,
                40404: 26052,
                40405: 26060,
                40406: 26066,
                40407: 26075,
                40408: 26073,
                40409: 26080,
                40410: 26081,
                40411: 26097,
                40412: 26482,
                40413: 26122,
                40414: 26115,
                40415: 26107,
                40416: 26483,
                40417: 26165,
                40418: 26166,
                40419: 26164,
                40420: 26140,
                40421: 26191,
                40422: 26180,
                40423: 26185,
                40424: 26177,
                40425: 26206,
                40426: 26205,
                40427: 26212,
                40428: 26215,
                40429: 26216,
                40430: 26207,
                40431: 26210,
                40432: 26224,
                40433: 26243,
                40434: 26248,
                40435: 26254,
                40436: 26249,
                40437: 26244,
                40438: 26264,
                40439: 26269,
                40440: 26305,
                40441: 26297,
                40442: 26313,
                40443: 26302,
                40444: 26300,
                40512: 26308,
                40513: 26296,
                40514: 26326,
                40515: 26330,
                40516: 26336,
                40517: 26175,
                40518: 26342,
                40519: 26345,
                40520: 26352,
                40521: 26357,
                40522: 26359,
                40523: 26383,
                40524: 26390,
                40525: 26398,
                40526: 26406,
                40527: 26407,
                40528: 38712,
                40529: 26414,
                40530: 26431,
                40531: 26422,
                40532: 26433,
                40533: 26424,
                40534: 26423,
                40535: 26438,
                40536: 26462,
                40537: 26464,
                40538: 26457,
                40539: 26467,
                40540: 26468,
                40541: 26505,
                40542: 26480,
                40543: 26537,
                40544: 26492,
                40545: 26474,
                40546: 26508,
                40547: 26507,
                40548: 26534,
                40549: 26529,
                40550: 26501,
                40551: 26551,
                40552: 26607,
                40553: 26548,
                40554: 26604,
                40555: 26547,
                40556: 26601,
                40557: 26552,
                40558: 26596,
                40559: 26590,
                40560: 26589,
                40561: 26594,
                40562: 26606,
                40563: 26553,
                40564: 26574,
                40565: 26566,
                40566: 26599,
                40567: 27292,
                40568: 26654,
                40569: 26694,
                40570: 26665,
                40571: 26688,
                40572: 26701,
                40573: 26674,
                40574: 26702,
                40576: 26803,
                40577: 26667,
                40578: 26713,
                40579: 26723,
                40580: 26743,
                40581: 26751,
                40582: 26783,
                40583: 26767,
                40584: 26797,
                40585: 26772,
                40586: 26781,
                40587: 26779,
                40588: 26755,
                40589: 27310,
                40590: 26809,
                40591: 26740,
                40592: 26805,
                40593: 26784,
                40594: 26810,
                40595: 26895,
                40596: 26765,
                40597: 26750,
                40598: 26881,
                40599: 26826,
                40600: 26888,
                40601: 26840,
                40602: 26914,
                40603: 26918,
                40604: 26849,
                40605: 26892,
                40606: 26829,
                40607: 26836,
                40608: 26855,
                40609: 26837,
                40610: 26934,
                40611: 26898,
                40612: 26884,
                40613: 26839,
                40614: 26851,
                40615: 26917,
                40616: 26873,
                40617: 26848,
                40618: 26863,
                40619: 26920,
                40620: 26922,
                40621: 26906,
                40622: 26915,
                40623: 26913,
                40624: 26822,
                40625: 27001,
                40626: 26999,
                40627: 26972,
                40628: 27e3,
                40629: 26987,
                40630: 26964,
                40631: 27006,
                40632: 26990,
                40633: 26937,
                40634: 26996,
                40635: 26941,
                40636: 26969,
                40637: 26928,
                40638: 26977,
                40639: 26974,
                40640: 26973,
                40641: 27009,
                40642: 26986,
                40643: 27058,
                40644: 27054,
                40645: 27088,
                40646: 27071,
                40647: 27073,
                40648: 27091,
                40649: 27070,
                40650: 27086,
                40651: 23528,
                40652: 27082,
                40653: 27101,
                40654: 27067,
                40655: 27075,
                40656: 27047,
                40657: 27182,
                40658: 27025,
                40659: 27040,
                40660: 27036,
                40661: 27029,
                40662: 27060,
                40663: 27102,
                40664: 27112,
                40665: 27138,
                40666: 27163,
                40667: 27135,
                40668: 27402,
                40669: 27129,
                40670: 27122,
                40671: 27111,
                40672: 27141,
                40673: 27057,
                40674: 27166,
                40675: 27117,
                40676: 27156,
                40677: 27115,
                40678: 27146,
                40679: 27154,
                40680: 27329,
                40681: 27171,
                40682: 27155,
                40683: 27204,
                40684: 27148,
                40685: 27250,
                40686: 27190,
                40687: 27256,
                40688: 27207,
                40689: 27234,
                40690: 27225,
                40691: 27238,
                40692: 27208,
                40693: 27192,
                40694: 27170,
                40695: 27280,
                40696: 27277,
                40697: 27296,
                40698: 27268,
                40699: 27298,
                40700: 27299,
                40768: 27287,
                40769: 34327,
                40770: 27323,
                40771: 27331,
                40772: 27330,
                40773: 27320,
                40774: 27315,
                40775: 27308,
                40776: 27358,
                40777: 27345,
                40778: 27359,
                40779: 27306,
                40780: 27354,
                40781: 27370,
                40782: 27387,
                40783: 27397,
                40784: 34326,
                40785: 27386,
                40786: 27410,
                40787: 27414,
                40788: 39729,
                40789: 27423,
                40790: 27448,
                40791: 27447,
                40792: 30428,
                40793: 27449,
                40794: 39150,
                40795: 27463,
                40796: 27459,
                40797: 27465,
                40798: 27472,
                40799: 27481,
                40800: 27476,
                40801: 27483,
                40802: 27487,
                40803: 27489,
                40804: 27512,
                40805: 27513,
                40806: 27519,
                40807: 27520,
                40808: 27524,
                40809: 27523,
                40810: 27533,
                40811: 27544,
                40812: 27541,
                40813: 27550,
                40814: 27556,
                40815: 27562,
                40816: 27563,
                40817: 27567,
                40818: 27570,
                40819: 27569,
                40820: 27571,
                40821: 27575,
                40822: 27580,
                40823: 27590,
                40824: 27595,
                40825: 27603,
                40826: 27615,
                40827: 27628,
                40828: 27627,
                40829: 27635,
                40830: 27631,
                40832: 40638,
                40833: 27656,
                40834: 27667,
                40835: 27668,
                40836: 27675,
                40837: 27684,
                40838: 27683,
                40839: 27742,
                40840: 27733,
                40841: 27746,
                40842: 27754,
                40843: 27778,
                40844: 27789,
                40845: 27802,
                40846: 27777,
                40847: 27803,
                40848: 27774,
                40849: 27752,
                40850: 27763,
                40851: 27794,
                40852: 27792,
                40853: 27844,
                40854: 27889,
                40855: 27859,
                40856: 27837,
                40857: 27863,
                40858: 27845,
                40859: 27869,
                40860: 27822,
                40861: 27825,
                40862: 27838,
                40863: 27834,
                40864: 27867,
                40865: 27887,
                40866: 27865,
                40867: 27882,
                40868: 27935,
                40869: 34893,
                40870: 27958,
                40871: 27947,
                40872: 27965,
                40873: 27960,
                40874: 27929,
                40875: 27957,
                40876: 27955,
                40877: 27922,
                40878: 27916,
                40879: 28003,
                40880: 28051,
                40881: 28004,
                40882: 27994,
                40883: 28025,
                40884: 27993,
                40885: 28046,
                40886: 28053,
                40887: 28644,
                40888: 28037,
                40889: 28153,
                40890: 28181,
                40891: 28170,
                40892: 28085,
                40893: 28103,
                40894: 28134,
                40895: 28088,
                40896: 28102,
                40897: 28140,
                40898: 28126,
                40899: 28108,
                40900: 28136,
                40901: 28114,
                40902: 28101,
                40903: 28154,
                40904: 28121,
                40905: 28132,
                40906: 28117,
                40907: 28138,
                40908: 28142,
                40909: 28205,
                40910: 28270,
                40911: 28206,
                40912: 28185,
                40913: 28274,
                40914: 28255,
                40915: 28222,
                40916: 28195,
                40917: 28267,
                40918: 28203,
                40919: 28278,
                40920: 28237,
                40921: 28191,
                40922: 28227,
                40923: 28218,
                40924: 28238,
                40925: 28196,
                40926: 28415,
                40927: 28189,
                40928: 28216,
                40929: 28290,
                40930: 28330,
                40931: 28312,
                40932: 28361,
                40933: 28343,
                40934: 28371,
                40935: 28349,
                40936: 28335,
                40937: 28356,
                40938: 28338,
                40939: 28372,
                40940: 28373,
                40941: 28303,
                40942: 28325,
                40943: 28354,
                40944: 28319,
                40945: 28481,
                40946: 28433,
                40947: 28748,
                40948: 28396,
                40949: 28408,
                40950: 28414,
                40951: 28479,
                40952: 28402,
                40953: 28465,
                40954: 28399,
                40955: 28466,
                40956: 28364,
                161: 65377,
                162: 65378,
                163: 65379,
                164: 65380,
                165: 65381,
                166: 65382,
                167: 65383,
                168: 65384,
                169: 65385,
                170: 65386,
                171: 65387,
                172: 65388,
                173: 65389,
                174: 65390,
                175: 65391,
                176: 65392,
                177: 65393,
                178: 65394,
                179: 65395,
                180: 65396,
                181: 65397,
                182: 65398,
                183: 65399,
                184: 65400,
                185: 65401,
                186: 65402,
                187: 65403,
                188: 65404,
                189: 65405,
                190: 65406,
                191: 65407,
                192: 65408,
                193: 65409,
                194: 65410,
                195: 65411,
                196: 65412,
                197: 65413,
                198: 65414,
                199: 65415,
                200: 65416,
                201: 65417,
                202: 65418,
                203: 65419,
                204: 65420,
                205: 65421,
                206: 65422,
                207: 65423,
                208: 65424,
                209: 65425,
                210: 65426,
                211: 65427,
                212: 65428,
                213: 65429,
                214: 65430,
                215: 65431,
                216: 65432,
                217: 65433,
                218: 65434,
                219: 65435,
                220: 65436,
                221: 65437,
                222: 65438,
                223: 65439,
                57408: 28478,
                57409: 28435,
                57410: 28407,
                57411: 28550,
                57412: 28538,
                57413: 28536,
                57414: 28545,
                57415: 28544,
                57416: 28527,
                57417: 28507,
                57418: 28659,
                57419: 28525,
                57420: 28546,
                57421: 28540,
                57422: 28504,
                57423: 28558,
                57424: 28561,
                57425: 28610,
                57426: 28518,
                57427: 28595,
                57428: 28579,
                57429: 28577,
                57430: 28580,
                57431: 28601,
                57432: 28614,
                57433: 28586,
                57434: 28639,
                57435: 28629,
                57436: 28652,
                57437: 28628,
                57438: 28632,
                57439: 28657,
                57440: 28654,
                57441: 28635,
                57442: 28681,
                57443: 28683,
                57444: 28666,
                57445: 28689,
                57446: 28673,
                57447: 28687,
                57448: 28670,
                57449: 28699,
                57450: 28698,
                57451: 28532,
                57452: 28701,
                57453: 28696,
                57454: 28703,
                57455: 28720,
                57456: 28734,
                57457: 28722,
                57458: 28753,
                57459: 28771,
                57460: 28825,
                57461: 28818,
                57462: 28847,
                57463: 28913,
                57464: 28844,
                57465: 28856,
                57466: 28851,
                57467: 28846,
                57468: 28895,
                57469: 28875,
                57470: 28893,
                57472: 28889,
                57473: 28937,
                57474: 28925,
                57475: 28956,
                57476: 28953,
                57477: 29029,
                57478: 29013,
                57479: 29064,
                57480: 29030,
                57481: 29026,
                57482: 29004,
                57483: 29014,
                57484: 29036,
                57485: 29071,
                57486: 29179,
                57487: 29060,
                57488: 29077,
                57489: 29096,
                57490: 29100,
                57491: 29143,
                57492: 29113,
                57493: 29118,
                57494: 29138,
                57495: 29129,
                57496: 29140,
                57497: 29134,
                57498: 29152,
                57499: 29164,
                57500: 29159,
                57501: 29173,
                57502: 29180,
                57503: 29177,
                57504: 29183,
                57505: 29197,
                57506: 29200,
                57507: 29211,
                57508: 29224,
                57509: 29229,
                57510: 29228,
                57511: 29232,
                57512: 29234,
                57513: 29243,
                57514: 29244,
                57515: 29247,
                57516: 29248,
                57517: 29254,
                57518: 29259,
                57519: 29272,
                57520: 29300,
                57521: 29310,
                57522: 29314,
                57523: 29313,
                57524: 29319,
                57525: 29330,
                57526: 29334,
                57527: 29346,
                57528: 29351,
                57529: 29369,
                57530: 29362,
                57531: 29379,
                57532: 29382,
                57533: 29380,
                57534: 29390,
                57535: 29394,
                57536: 29410,
                57537: 29408,
                57538: 29409,
                57539: 29433,
                57540: 29431,
                57541: 20495,
                57542: 29463,
                57543: 29450,
                57544: 29468,
                57545: 29462,
                57546: 29469,
                57547: 29492,
                57548: 29487,
                57549: 29481,
                57550: 29477,
                57551: 29502,
                57552: 29518,
                57553: 29519,
                57554: 40664,
                57555: 29527,
                57556: 29546,
                57557: 29544,
                57558: 29552,
                57559: 29560,
                57560: 29557,
                57561: 29563,
                57562: 29562,
                57563: 29640,
                57564: 29619,
                57565: 29646,
                57566: 29627,
                57567: 29632,
                57568: 29669,
                57569: 29678,
                57570: 29662,
                57571: 29858,
                57572: 29701,
                57573: 29807,
                57574: 29733,
                57575: 29688,
                57576: 29746,
                57577: 29754,
                57578: 29781,
                57579: 29759,
                57580: 29791,
                57581: 29785,
                57582: 29761,
                57583: 29788,
                57584: 29801,
                57585: 29808,
                57586: 29795,
                57587: 29802,
                57588: 29814,
                57589: 29822,
                57590: 29835,
                57591: 29854,
                57592: 29863,
                57593: 29898,
                57594: 29903,
                57595: 29908,
                57596: 29681,
                57664: 29920,
                57665: 29923,
                57666: 29927,
                57667: 29929,
                57668: 29934,
                57669: 29938,
                57670: 29936,
                57671: 29937,
                57672: 29944,
                57673: 29943,
                57674: 29956,
                57675: 29955,
                57676: 29957,
                57677: 29964,
                57678: 29966,
                57679: 29965,
                57680: 29973,
                57681: 29971,
                57682: 29982,
                57683: 29990,
                57684: 29996,
                57685: 30012,
                57686: 30020,
                57687: 30029,
                57688: 30026,
                57689: 30025,
                57690: 30043,
                57691: 30022,
                57692: 30042,
                57693: 30057,
                57694: 30052,
                57695: 30055,
                57696: 30059,
                57697: 30061,
                57698: 30072,
                57699: 30070,
                57700: 30086,
                57701: 30087,
                57702: 30068,
                57703: 30090,
                57704: 30089,
                57705: 30082,
                57706: 30100,
                57707: 30106,
                57708: 30109,
                57709: 30117,
                57710: 30115,
                57711: 30146,
                57712: 30131,
                57713: 30147,
                57714: 30133,
                57715: 30141,
                57716: 30136,
                57717: 30140,
                57718: 30129,
                57719: 30157,
                57720: 30154,
                57721: 30162,
                57722: 30169,
                57723: 30179,
                57724: 30174,
                57725: 30206,
                57726: 30207,
                57728: 30204,
                57729: 30209,
                57730: 30192,
                57731: 30202,
                57732: 30194,
                57733: 30195,
                57734: 30219,
                57735: 30221,
                57736: 30217,
                57737: 30239,
                57738: 30247,
                57739: 30240,
                57740: 30241,
                57741: 30242,
                57742: 30244,
                57743: 30260,
                57744: 30256,
                57745: 30267,
                57746: 30279,
                57747: 30280,
                57748: 30278,
                57749: 30300,
                57750: 30296,
                57751: 30305,
                57752: 30306,
                57753: 30312,
                57754: 30313,
                57755: 30314,
                57756: 30311,
                57757: 30316,
                57758: 30320,
                57759: 30322,
                57760: 30326,
                57761: 30328,
                57762: 30332,
                57763: 30336,
                57764: 30339,
                57765: 30344,
                57766: 30347,
                57767: 30350,
                57768: 30358,
                57769: 30355,
                57770: 30361,
                57771: 30362,
                57772: 30384,
                57773: 30388,
                57774: 30392,
                57775: 30393,
                57776: 30394,
                57777: 30402,
                57778: 30413,
                57779: 30422,
                57780: 30418,
                57781: 30430,
                57782: 30433,
                57783: 30437,
                57784: 30439,
                57785: 30442,
                57786: 34351,
                57787: 30459,
                57788: 30472,
                57789: 30471,
                57790: 30468,
                57791: 30505,
                57792: 30500,
                57793: 30494,
                57794: 30501,
                57795: 30502,
                57796: 30491,
                57797: 30519,
                57798: 30520,
                57799: 30535,
                57800: 30554,
                57801: 30568,
                57802: 30571,
                57803: 30555,
                57804: 30565,
                57805: 30591,
                57806: 30590,
                57807: 30585,
                57808: 30606,
                57809: 30603,
                57810: 30609,
                57811: 30624,
                57812: 30622,
                57813: 30640,
                57814: 30646,
                57815: 30649,
                57816: 30655,
                57817: 30652,
                57818: 30653,
                57819: 30651,
                57820: 30663,
                57821: 30669,
                57822: 30679,
                57823: 30682,
                57824: 30684,
                57825: 30691,
                57826: 30702,
                57827: 30716,
                57828: 30732,
                57829: 30738,
                57830: 31014,
                57831: 30752,
                57832: 31018,
                57833: 30789,
                57834: 30862,
                57835: 30836,
                57836: 30854,
                57837: 30844,
                57838: 30874,
                57839: 30860,
                57840: 30883,
                57841: 30901,
                57842: 30890,
                57843: 30895,
                57844: 30929,
                57845: 30918,
                57846: 30923,
                57847: 30932,
                57848: 30910,
                57849: 30908,
                57850: 30917,
                57851: 30922,
                57852: 30956,
                57920: 30951,
                57921: 30938,
                57922: 30973,
                57923: 30964,
                57924: 30983,
                57925: 30994,
                57926: 30993,
                57927: 31001,
                57928: 31020,
                57929: 31019,
                57930: 31040,
                57931: 31072,
                57932: 31063,
                57933: 31071,
                57934: 31066,
                57935: 31061,
                57936: 31059,
                57937: 31098,
                57938: 31103,
                57939: 31114,
                57940: 31133,
                57941: 31143,
                57942: 40779,
                57943: 31146,
                57944: 31150,
                57945: 31155,
                57946: 31161,
                57947: 31162,
                57948: 31177,
                57949: 31189,
                57950: 31207,
                57951: 31212,
                57952: 31201,
                57953: 31203,
                57954: 31240,
                57955: 31245,
                57956: 31256,
                57957: 31257,
                57958: 31264,
                57959: 31263,
                57960: 31104,
                57961: 31281,
                57962: 31291,
                57963: 31294,
                57964: 31287,
                57965: 31299,
                57966: 31319,
                57967: 31305,
                57968: 31329,
                57969: 31330,
                57970: 31337,
                57971: 40861,
                57972: 31344,
                57973: 31353,
                57974: 31357,
                57975: 31368,
                57976: 31383,
                57977: 31381,
                57978: 31384,
                57979: 31382,
                57980: 31401,
                57981: 31432,
                57982: 31408,
                57984: 31414,
                57985: 31429,
                57986: 31428,
                57987: 31423,
                57988: 36995,
                57989: 31431,
                57990: 31434,
                57991: 31437,
                57992: 31439,
                57993: 31445,
                57994: 31443,
                57995: 31449,
                57996: 31450,
                57997: 31453,
                57998: 31457,
                57999: 31458,
                58e3: 31462,
                58001: 31469,
                58002: 31472,
                58003: 31490,
                58004: 31503,
                58005: 31498,
                58006: 31494,
                58007: 31539,
                58008: 31512,
                58009: 31513,
                58010: 31518,
                58011: 31541,
                58012: 31528,
                58013: 31542,
                58014: 31568,
                58015: 31610,
                58016: 31492,
                58017: 31565,
                58018: 31499,
                58019: 31564,
                58020: 31557,
                58021: 31605,
                58022: 31589,
                58023: 31604,
                58024: 31591,
                58025: 31600,
                58026: 31601,
                58027: 31596,
                58028: 31598,
                58029: 31645,
                58030: 31640,
                58031: 31647,
                58032: 31629,
                58033: 31644,
                58034: 31642,
                58035: 31627,
                58036: 31634,
                58037: 31631,
                58038: 31581,
                58039: 31641,
                58040: 31691,
                58041: 31681,
                58042: 31692,
                58043: 31695,
                58044: 31668,
                58045: 31686,
                58046: 31709,
                58047: 31721,
                58048: 31761,
                58049: 31764,
                58050: 31718,
                58051: 31717,
                58052: 31840,
                58053: 31744,
                58054: 31751,
                58055: 31763,
                58056: 31731,
                58057: 31735,
                58058: 31767,
                58059: 31757,
                58060: 31734,
                58061: 31779,
                58062: 31783,
                58063: 31786,
                58064: 31775,
                58065: 31799,
                58066: 31787,
                58067: 31805,
                58068: 31820,
                58069: 31811,
                58070: 31828,
                58071: 31823,
                58072: 31808,
                58073: 31824,
                58074: 31832,
                58075: 31839,
                58076: 31844,
                58077: 31830,
                58078: 31845,
                58079: 31852,
                58080: 31861,
                58081: 31875,
                58082: 31888,
                58083: 31908,
                58084: 31917,
                58085: 31906,
                58086: 31915,
                58087: 31905,
                58088: 31912,
                58089: 31923,
                58090: 31922,
                58091: 31921,
                58092: 31918,
                58093: 31929,
                58094: 31933,
                58095: 31936,
                58096: 31941,
                58097: 31938,
                58098: 31960,
                58099: 31954,
                58100: 31964,
                58101: 31970,
                58102: 39739,
                58103: 31983,
                58104: 31986,
                58105: 31988,
                58106: 31990,
                58107: 31994,
                58108: 32006,
                58176: 32002,
                58177: 32028,
                58178: 32021,
                58179: 32010,
                58180: 32069,
                58181: 32075,
                58182: 32046,
                58183: 32050,
                58184: 32063,
                58185: 32053,
                58186: 32070,
                58187: 32115,
                58188: 32086,
                58189: 32078,
                58190: 32114,
                58191: 32104,
                58192: 32110,
                58193: 32079,
                58194: 32099,
                58195: 32147,
                58196: 32137,
                58197: 32091,
                58198: 32143,
                58199: 32125,
                58200: 32155,
                58201: 32186,
                58202: 32174,
                58203: 32163,
                58204: 32181,
                58205: 32199,
                58206: 32189,
                58207: 32171,
                58208: 32317,
                58209: 32162,
                58210: 32175,
                58211: 32220,
                58212: 32184,
                58213: 32159,
                58214: 32176,
                58215: 32216,
                58216: 32221,
                58217: 32228,
                58218: 32222,
                58219: 32251,
                58220: 32242,
                58221: 32225,
                58222: 32261,
                58223: 32266,
                58224: 32291,
                58225: 32289,
                58226: 32274,
                58227: 32305,
                58228: 32287,
                58229: 32265,
                58230: 32267,
                58231: 32290,
                58232: 32326,
                58233: 32358,
                58234: 32315,
                58235: 32309,
                58236: 32313,
                58237: 32323,
                58238: 32311,
                58240: 32306,
                58241: 32314,
                58242: 32359,
                58243: 32349,
                58244: 32342,
                58245: 32350,
                58246: 32345,
                58247: 32346,
                58248: 32377,
                58249: 32362,
                58250: 32361,
                58251: 32380,
                58252: 32379,
                58253: 32387,
                58254: 32213,
                58255: 32381,
                58256: 36782,
                58257: 32383,
                58258: 32392,
                58259: 32393,
                58260: 32396,
                58261: 32402,
                58262: 32400,
                58263: 32403,
                58264: 32404,
                58265: 32406,
                58266: 32398,
                58267: 32411,
                58268: 32412,
                58269: 32568,
                58270: 32570,
                58271: 32581,
                58272: 32588,
                58273: 32589,
                58274: 32590,
                58275: 32592,
                58276: 32593,
                58277: 32597,
                58278: 32596,
                58279: 32600,
                58280: 32607,
                58281: 32608,
                58282: 32616,
                58283: 32617,
                58284: 32615,
                58285: 32632,
                58286: 32642,
                58287: 32646,
                58288: 32643,
                58289: 32648,
                58290: 32647,
                58291: 32652,
                58292: 32660,
                58293: 32670,
                58294: 32669,
                58295: 32666,
                58296: 32675,
                58297: 32687,
                58298: 32690,
                58299: 32697,
                58300: 32686,
                58301: 32694,
                58302: 32696,
                58303: 35697,
                58304: 32709,
                58305: 32710,
                58306: 32714,
                58307: 32725,
                58308: 32724,
                58309: 32737,
                58310: 32742,
                58311: 32745,
                58312: 32755,
                58313: 32761,
                58314: 39132,
                58315: 32774,
                58316: 32772,
                58317: 32779,
                58318: 32786,
                58319: 32792,
                58320: 32793,
                58321: 32796,
                58322: 32801,
                58323: 32808,
                58324: 32831,
                58325: 32827,
                58326: 32842,
                58327: 32838,
                58328: 32850,
                58329: 32856,
                58330: 32858,
                58331: 32863,
                58332: 32866,
                58333: 32872,
                58334: 32883,
                58335: 32882,
                58336: 32880,
                58337: 32886,
                58338: 32889,
                58339: 32893,
                58340: 32895,
                58341: 32900,
                58342: 32902,
                58343: 32901,
                58344: 32923,
                58345: 32915,
                58346: 32922,
                58347: 32941,
                58348: 20880,
                58349: 32940,
                58350: 32987,
                58351: 32997,
                58352: 32985,
                58353: 32989,
                58354: 32964,
                58355: 32986,
                58356: 32982,
                58357: 33033,
                58358: 33007,
                58359: 33009,
                58360: 33051,
                58361: 33065,
                58362: 33059,
                58363: 33071,
                58364: 33099,
                58432: 38539,
                58433: 33094,
                58434: 33086,
                58435: 33107,
                58436: 33105,
                58437: 33020,
                58438: 33137,
                58439: 33134,
                58440: 33125,
                58441: 33126,
                58442: 33140,
                58443: 33155,
                58444: 33160,
                58445: 33162,
                58446: 33152,
                58447: 33154,
                58448: 33184,
                58449: 33173,
                58450: 33188,
                58451: 33187,
                58452: 33119,
                58453: 33171,
                58454: 33193,
                58455: 33200,
                58456: 33205,
                58457: 33214,
                58458: 33208,
                58459: 33213,
                58460: 33216,
                58461: 33218,
                58462: 33210,
                58463: 33225,
                58464: 33229,
                58465: 33233,
                58466: 33241,
                58467: 33240,
                58468: 33224,
                58469: 33242,
                58470: 33247,
                58471: 33248,
                58472: 33255,
                58473: 33274,
                58474: 33275,
                58475: 33278,
                58476: 33281,
                58477: 33282,
                58478: 33285,
                58479: 33287,
                58480: 33290,
                58481: 33293,
                58482: 33296,
                58483: 33302,
                58484: 33321,
                58485: 33323,
                58486: 33336,
                58487: 33331,
                58488: 33344,
                58489: 33369,
                58490: 33368,
                58491: 33373,
                58492: 33370,
                58493: 33375,
                58494: 33380,
                58496: 33378,
                58497: 33384,
                58498: 33386,
                58499: 33387,
                58500: 33326,
                58501: 33393,
                58502: 33399,
                58503: 33400,
                58504: 33406,
                58505: 33421,
                58506: 33426,
                58507: 33451,
                58508: 33439,
                58509: 33467,
                58510: 33452,
                58511: 33505,
                58512: 33507,
                58513: 33503,
                58514: 33490,
                58515: 33524,
                58516: 33523,
                58517: 33530,
                58518: 33683,
                58519: 33539,
                58520: 33531,
                58521: 33529,
                58522: 33502,
                58523: 33542,
                58524: 33500,
                58525: 33545,
                58526: 33497,
                58527: 33589,
                58528: 33588,
                58529: 33558,
                58530: 33586,
                58531: 33585,
                58532: 33600,
                58533: 33593,
                58534: 33616,
                58535: 33605,
                58536: 33583,
                58537: 33579,
                58538: 33559,
                58539: 33560,
                58540: 33669,
                58541: 33690,
                58542: 33706,
                58543: 33695,
                58544: 33698,
                58545: 33686,
                58546: 33571,
                58547: 33678,
                58548: 33671,
                58549: 33674,
                58550: 33660,
                58551: 33717,
                58552: 33651,
                58553: 33653,
                58554: 33696,
                58555: 33673,
                58556: 33704,
                58557: 33780,
                58558: 33811,
                58559: 33771,
                58560: 33742,
                58561: 33789,
                58562: 33795,
                58563: 33752,
                58564: 33803,
                58565: 33729,
                58566: 33783,
                58567: 33799,
                58568: 33760,
                58569: 33778,
                58570: 33805,
                58571: 33826,
                58572: 33824,
                58573: 33725,
                58574: 33848,
                58575: 34054,
                58576: 33787,
                58577: 33901,
                58578: 33834,
                58579: 33852,
                58580: 34138,
                58581: 33924,
                58582: 33911,
                58583: 33899,
                58584: 33965,
                58585: 33902,
                58586: 33922,
                58587: 33897,
                58588: 33862,
                58589: 33836,
                58590: 33903,
                58591: 33913,
                58592: 33845,
                58593: 33994,
                58594: 33890,
                58595: 33977,
                58596: 33983,
                58597: 33951,
                58598: 34009,
                58599: 33997,
                58600: 33979,
                58601: 34010,
                58602: 34e3,
                58603: 33985,
                58604: 33990,
                58605: 34006,
                58606: 33953,
                58607: 34081,
                58608: 34047,
                58609: 34036,
                58610: 34071,
                58611: 34072,
                58612: 34092,
                58613: 34079,
                58614: 34069,
                58615: 34068,
                58616: 34044,
                58617: 34112,
                58618: 34147,
                58619: 34136,
                58620: 34120,
                58688: 34113,
                58689: 34306,
                58690: 34123,
                58691: 34133,
                58692: 34176,
                58693: 34212,
                58694: 34184,
                58695: 34193,
                58696: 34186,
                58697: 34216,
                58698: 34157,
                58699: 34196,
                58700: 34203,
                58701: 34282,
                58702: 34183,
                58703: 34204,
                58704: 34167,
                58705: 34174,
                58706: 34192,
                58707: 34249,
                58708: 34234,
                58709: 34255,
                58710: 34233,
                58711: 34256,
                58712: 34261,
                58713: 34269,
                58714: 34277,
                58715: 34268,
                58716: 34297,
                58717: 34314,
                58718: 34323,
                58719: 34315,
                58720: 34302,
                58721: 34298,
                58722: 34310,
                58723: 34338,
                58724: 34330,
                58725: 34352,
                58726: 34367,
                58727: 34381,
                58728: 20053,
                58729: 34388,
                58730: 34399,
                58731: 34407,
                58732: 34417,
                58733: 34451,
                58734: 34467,
                58735: 34473,
                58736: 34474,
                58737: 34443,
                58738: 34444,
                58739: 34486,
                58740: 34479,
                58741: 34500,
                58742: 34502,
                58743: 34480,
                58744: 34505,
                58745: 34851,
                58746: 34475,
                58747: 34516,
                58748: 34526,
                58749: 34537,
                58750: 34540,
                58752: 34527,
                58753: 34523,
                58754: 34543,
                58755: 34578,
                58756: 34566,
                58757: 34568,
                58758: 34560,
                58759: 34563,
                58760: 34555,
                58761: 34577,
                58762: 34569,
                58763: 34573,
                58764: 34553,
                58765: 34570,
                58766: 34612,
                58767: 34623,
                58768: 34615,
                58769: 34619,
                58770: 34597,
                58771: 34601,
                58772: 34586,
                58773: 34656,
                58774: 34655,
                58775: 34680,
                58776: 34636,
                58777: 34638,
                58778: 34676,
                58779: 34647,
                58780: 34664,
                58781: 34670,
                58782: 34649,
                58783: 34643,
                58784: 34659,
                58785: 34666,
                58786: 34821,
                58787: 34722,
                58788: 34719,
                58789: 34690,
                58790: 34735,
                58791: 34763,
                58792: 34749,
                58793: 34752,
                58794: 34768,
                58795: 38614,
                58796: 34731,
                58797: 34756,
                58798: 34739,
                58799: 34759,
                58800: 34758,
                58801: 34747,
                58802: 34799,
                58803: 34802,
                58804: 34784,
                58805: 34831,
                58806: 34829,
                58807: 34814,
                58808: 34806,
                58809: 34807,
                58810: 34830,
                58811: 34770,
                58812: 34833,
                58813: 34838,
                58814: 34837,
                58815: 34850,
                58816: 34849,
                58817: 34865,
                58818: 34870,
                58819: 34873,
                58820: 34855,
                58821: 34875,
                58822: 34884,
                58823: 34882,
                58824: 34898,
                58825: 34905,
                58826: 34910,
                58827: 34914,
                58828: 34923,
                58829: 34945,
                58830: 34942,
                58831: 34974,
                58832: 34933,
                58833: 34941,
                58834: 34997,
                58835: 34930,
                58836: 34946,
                58837: 34967,
                58838: 34962,
                58839: 34990,
                58840: 34969,
                58841: 34978,
                58842: 34957,
                58843: 34980,
                58844: 34992,
                58845: 35007,
                58846: 34993,
                58847: 35011,
                58848: 35012,
                58849: 35028,
                58850: 35032,
                58851: 35033,
                58852: 35037,
                58853: 35065,
                58854: 35074,
                58855: 35068,
                58856: 35060,
                58857: 35048,
                58858: 35058,
                58859: 35076,
                58860: 35084,
                58861: 35082,
                58862: 35091,
                58863: 35139,
                58864: 35102,
                58865: 35109,
                58866: 35114,
                58867: 35115,
                58868: 35137,
                58869: 35140,
                58870: 35131,
                58871: 35126,
                58872: 35128,
                58873: 35148,
                58874: 35101,
                58875: 35168,
                58876: 35166,
                58944: 35174,
                58945: 35172,
                58946: 35181,
                58947: 35178,
                58948: 35183,
                58949: 35188,
                58950: 35191,
                58951: 35198,
                58952: 35203,
                58953: 35208,
                58954: 35210,
                58955: 35219,
                58956: 35224,
                58957: 35233,
                58958: 35241,
                58959: 35238,
                58960: 35244,
                58961: 35247,
                58962: 35250,
                58963: 35258,
                58964: 35261,
                58965: 35263,
                58966: 35264,
                58967: 35290,
                58968: 35292,
                58969: 35293,
                58970: 35303,
                58971: 35316,
                58972: 35320,
                58973: 35331,
                58974: 35350,
                58975: 35344,
                58976: 35340,
                58977: 35355,
                58978: 35357,
                58979: 35365,
                58980: 35382,
                58981: 35393,
                58982: 35419,
                58983: 35410,
                58984: 35398,
                58985: 35400,
                58986: 35452,
                58987: 35437,
                58988: 35436,
                58989: 35426,
                58990: 35461,
                58991: 35458,
                58992: 35460,
                58993: 35496,
                58994: 35489,
                58995: 35473,
                58996: 35493,
                58997: 35494,
                58998: 35482,
                58999: 35491,
                59e3: 35524,
                59001: 35533,
                59002: 35522,
                59003: 35546,
                59004: 35563,
                59005: 35571,
                59006: 35559,
                59008: 35556,
                59009: 35569,
                59010: 35604,
                59011: 35552,
                59012: 35554,
                59013: 35575,
                59014: 35550,
                59015: 35547,
                59016: 35596,
                59017: 35591,
                59018: 35610,
                59019: 35553,
                59020: 35606,
                59021: 35600,
                59022: 35607,
                59023: 35616,
                59024: 35635,
                59025: 38827,
                59026: 35622,
                59027: 35627,
                59028: 35646,
                59029: 35624,
                59030: 35649,
                59031: 35660,
                59032: 35663,
                59033: 35662,
                59034: 35657,
                59035: 35670,
                59036: 35675,
                59037: 35674,
                59038: 35691,
                59039: 35679,
                59040: 35692,
                59041: 35695,
                59042: 35700,
                59043: 35709,
                59044: 35712,
                59045: 35724,
                59046: 35726,
                59047: 35730,
                59048: 35731,
                59049: 35734,
                59050: 35737,
                59051: 35738,
                59052: 35898,
                59053: 35905,
                59054: 35903,
                59055: 35912,
                59056: 35916,
                59057: 35918,
                59058: 35920,
                59059: 35925,
                59060: 35938,
                59061: 35948,
                59062: 35960,
                59063: 35962,
                59064: 35970,
                59065: 35977,
                59066: 35973,
                59067: 35978,
                59068: 35981,
                59069: 35982,
                59070: 35988,
                59071: 35964,
                59072: 35992,
                59073: 25117,
                59074: 36013,
                59075: 36010,
                59076: 36029,
                59077: 36018,
                59078: 36019,
                59079: 36014,
                59080: 36022,
                59081: 36040,
                59082: 36033,
                59083: 36068,
                59084: 36067,
                59085: 36058,
                59086: 36093,
                59087: 36090,
                59088: 36091,
                59089: 36100,
                59090: 36101,
                59091: 36106,
                59092: 36103,
                59093: 36111,
                59094: 36109,
                59095: 36112,
                59096: 40782,
                59097: 36115,
                59098: 36045,
                59099: 36116,
                59100: 36118,
                59101: 36199,
                59102: 36205,
                59103: 36209,
                59104: 36211,
                59105: 36225,
                59106: 36249,
                59107: 36290,
                59108: 36286,
                59109: 36282,
                59110: 36303,
                59111: 36314,
                59112: 36310,
                59113: 36300,
                59114: 36315,
                59115: 36299,
                59116: 36330,
                59117: 36331,
                59118: 36319,
                59119: 36323,
                59120: 36348,
                59121: 36360,
                59122: 36361,
                59123: 36351,
                59124: 36381,
                59125: 36382,
                59126: 36368,
                59127: 36383,
                59128: 36418,
                59129: 36405,
                59130: 36400,
                59131: 36404,
                59132: 36426,
                59200: 36423,
                59201: 36425,
                59202: 36428,
                59203: 36432,
                59204: 36424,
                59205: 36441,
                59206: 36452,
                59207: 36448,
                59208: 36394,
                59209: 36451,
                59210: 36437,
                59211: 36470,
                59212: 36466,
                59213: 36476,
                59214: 36481,
                59215: 36487,
                59216: 36485,
                59217: 36484,
                59218: 36491,
                59219: 36490,
                59220: 36499,
                59221: 36497,
                59222: 36500,
                59223: 36505,
                59224: 36522,
                59225: 36513,
                59226: 36524,
                59227: 36528,
                59228: 36550,
                59229: 36529,
                59230: 36542,
                59231: 36549,
                59232: 36552,
                59233: 36555,
                59234: 36571,
                59235: 36579,
                59236: 36604,
                59237: 36603,
                59238: 36587,
                59239: 36606,
                59240: 36618,
                59241: 36613,
                59242: 36629,
                59243: 36626,
                59244: 36633,
                59245: 36627,
                59246: 36636,
                59247: 36639,
                59248: 36635,
                59249: 36620,
                59250: 36646,
                59251: 36659,
                59252: 36667,
                59253: 36665,
                59254: 36677,
                59255: 36674,
                59256: 36670,
                59257: 36684,
                59258: 36681,
                59259: 36678,
                59260: 36686,
                59261: 36695,
                59262: 36700,
                59264: 36706,
                59265: 36707,
                59266: 36708,
                59267: 36764,
                59268: 36767,
                59269: 36771,
                59270: 36781,
                59271: 36783,
                59272: 36791,
                59273: 36826,
                59274: 36837,
                59275: 36834,
                59276: 36842,
                59277: 36847,
                59278: 36999,
                59279: 36852,
                59280: 36869,
                59281: 36857,
                59282: 36858,
                59283: 36881,
                59284: 36885,
                59285: 36897,
                59286: 36877,
                59287: 36894,
                59288: 36886,
                59289: 36875,
                59290: 36903,
                59291: 36918,
                59292: 36917,
                59293: 36921,
                59294: 36856,
                59295: 36943,
                59296: 36944,
                59297: 36945,
                59298: 36946,
                59299: 36878,
                59300: 36937,
                59301: 36926,
                59302: 36950,
                59303: 36952,
                59304: 36958,
                59305: 36968,
                59306: 36975,
                59307: 36982,
                59308: 38568,
                59309: 36978,
                59310: 36994,
                59311: 36989,
                59312: 36993,
                59313: 36992,
                59314: 37002,
                59315: 37001,
                59316: 37007,
                59317: 37032,
                59318: 37039,
                59319: 37041,
                59320: 37045,
                59321: 37090,
                59322: 37092,
                59323: 25160,
                59324: 37083,
                59325: 37122,
                59326: 37138,
                59327: 37145,
                59328: 37170,
                59329: 37168,
                59330: 37194,
                59331: 37206,
                59332: 37208,
                59333: 37219,
                59334: 37221,
                59335: 37225,
                59336: 37235,
                59337: 37234,
                59338: 37259,
                59339: 37257,
                59340: 37250,
                59341: 37282,
                59342: 37291,
                59343: 37295,
                59344: 37290,
                59345: 37301,
                59346: 37300,
                59347: 37306,
                59348: 37312,
                59349: 37313,
                59350: 37321,
                59351: 37323,
                59352: 37328,
                59353: 37334,
                59354: 37343,
                59355: 37345,
                59356: 37339,
                59357: 37372,
                59358: 37365,
                59359: 37366,
                59360: 37406,
                59361: 37375,
                59362: 37396,
                59363: 37420,
                59364: 37397,
                59365: 37393,
                59366: 37470,
                59367: 37463,
                59368: 37445,
                59369: 37449,
                59370: 37476,
                59371: 37448,
                59372: 37525,
                59373: 37439,
                59374: 37451,
                59375: 37456,
                59376: 37532,
                59377: 37526,
                59378: 37523,
                59379: 37531,
                59380: 37466,
                59381: 37583,
                59382: 37561,
                59383: 37559,
                59384: 37609,
                59385: 37647,
                59386: 37626,
                59387: 37700,
                59388: 37678,
                59456: 37657,
                59457: 37666,
                59458: 37658,
                59459: 37667,
                59460: 37690,
                59461: 37685,
                59462: 37691,
                59463: 37724,
                59464: 37728,
                59465: 37756,
                59466: 37742,
                59467: 37718,
                59468: 37808,
                59469: 37804,
                59470: 37805,
                59471: 37780,
                59472: 37817,
                59473: 37846,
                59474: 37847,
                59475: 37864,
                59476: 37861,
                59477: 37848,
                59478: 37827,
                59479: 37853,
                59480: 37840,
                59481: 37832,
                59482: 37860,
                59483: 37914,
                59484: 37908,
                59485: 37907,
                59486: 37891,
                59487: 37895,
                59488: 37904,
                59489: 37942,
                59490: 37931,
                59491: 37941,
                59492: 37921,
                59493: 37946,
                59494: 37953,
                59495: 37970,
                59496: 37956,
                59497: 37979,
                59498: 37984,
                59499: 37986,
                59500: 37982,
                59501: 37994,
                59502: 37417,
                59503: 38e3,
                59504: 38005,
                59505: 38007,
                59506: 38013,
                59507: 37978,
                59508: 38012,
                59509: 38014,
                59510: 38017,
                59511: 38015,
                59512: 38274,
                59513: 38279,
                59514: 38282,
                59515: 38292,
                59516: 38294,
                59517: 38296,
                59518: 38297,
                59520: 38304,
                59521: 38312,
                59522: 38311,
                59523: 38317,
                59524: 38332,
                59525: 38331,
                59526: 38329,
                59527: 38334,
                59528: 38346,
                59529: 28662,
                59530: 38339,
                59531: 38349,
                59532: 38348,
                59533: 38357,
                59534: 38356,
                59535: 38358,
                59536: 38364,
                59537: 38369,
                59538: 38373,
                59539: 38370,
                59540: 38433,
                59541: 38440,
                59542: 38446,
                59543: 38447,
                59544: 38466,
                59545: 38476,
                59546: 38479,
                59547: 38475,
                59548: 38519,
                59549: 38492,
                59550: 38494,
                59551: 38493,
                59552: 38495,
                59553: 38502,
                59554: 38514,
                59555: 38508,
                59556: 38541,
                59557: 38552,
                59558: 38549,
                59559: 38551,
                59560: 38570,
                59561: 38567,
                59562: 38577,
                59563: 38578,
                59564: 38576,
                59565: 38580,
                59566: 38582,
                59567: 38584,
                59568: 38585,
                59569: 38606,
                59570: 38603,
                59571: 38601,
                59572: 38605,
                59573: 35149,
                59574: 38620,
                59575: 38669,
                59576: 38613,
                59577: 38649,
                59578: 38660,
                59579: 38662,
                59580: 38664,
                59581: 38675,
                59582: 38670,
                59583: 38673,
                59584: 38671,
                59585: 38678,
                59586: 38681,
                59587: 38692,
                59588: 38698,
                59589: 38704,
                59590: 38713,
                59591: 38717,
                59592: 38718,
                59593: 38724,
                59594: 38726,
                59595: 38728,
                59596: 38722,
                59597: 38729,
                59598: 38748,
                59599: 38752,
                59600: 38756,
                59601: 38758,
                59602: 38760,
                59603: 21202,
                59604: 38763,
                59605: 38769,
                59606: 38777,
                59607: 38789,
                59608: 38780,
                59609: 38785,
                59610: 38778,
                59611: 38790,
                59612: 38795,
                59613: 38799,
                59614: 38800,
                59615: 38812,
                59616: 38824,
                59617: 38822,
                59618: 38819,
                59619: 38835,
                59620: 38836,
                59621: 38851,
                59622: 38854,
                59623: 38856,
                59624: 38859,
                59625: 38876,
                59626: 38893,
                59627: 40783,
                59628: 38898,
                59629: 31455,
                59630: 38902,
                59631: 38901,
                59632: 38927,
                59633: 38924,
                59634: 38968,
                59635: 38948,
                59636: 38945,
                59637: 38967,
                59638: 38973,
                59639: 38982,
                59640: 38991,
                59641: 38987,
                59642: 39019,
                59643: 39023,
                59644: 39024,
                59712: 39025,
                59713: 39028,
                59714: 39027,
                59715: 39082,
                59716: 39087,
                59717: 39089,
                59718: 39094,
                59719: 39108,
                59720: 39107,
                59721: 39110,
                59722: 39145,
                59723: 39147,
                59724: 39171,
                59725: 39177,
                59726: 39186,
                59727: 39188,
                59728: 39192,
                59729: 39201,
                59730: 39197,
                59731: 39198,
                59732: 39204,
                59733: 39200,
                59734: 39212,
                59735: 39214,
                59736: 39229,
                59737: 39230,
                59738: 39234,
                59739: 39241,
                59740: 39237,
                59741: 39248,
                59742: 39243,
                59743: 39249,
                59744: 39250,
                59745: 39244,
                59746: 39253,
                59747: 39319,
                59748: 39320,
                59749: 39333,
                59750: 39341,
                59751: 39342,
                59752: 39356,
                59753: 39391,
                59754: 39387,
                59755: 39389,
                59756: 39384,
                59757: 39377,
                59758: 39405,
                59759: 39406,
                59760: 39409,
                59761: 39410,
                59762: 39419,
                59763: 39416,
                59764: 39425,
                59765: 39439,
                59766: 39429,
                59767: 39394,
                59768: 39449,
                59769: 39467,
                59770: 39479,
                59771: 39493,
                59772: 39490,
                59773: 39488,
                59774: 39491,
                59776: 39486,
                59777: 39509,
                59778: 39501,
                59779: 39515,
                59780: 39511,
                59781: 39519,
                59782: 39522,
                59783: 39525,
                59784: 39524,
                59785: 39529,
                59786: 39531,
                59787: 39530,
                59788: 39597,
                59789: 39600,
                59790: 39612,
                59791: 39616,
                59792: 39631,
                59793: 39633,
                59794: 39635,
                59795: 39636,
                59796: 39646,
                59797: 39647,
                59798: 39650,
                59799: 39651,
                59800: 39654,
                59801: 39663,
                59802: 39659,
                59803: 39662,
                59804: 39668,
                59805: 39665,
                59806: 39671,
                59807: 39675,
                59808: 39686,
                59809: 39704,
                59810: 39706,
                59811: 39711,
                59812: 39714,
                59813: 39715,
                59814: 39717,
                59815: 39719,
                59816: 39720,
                59817: 39721,
                59818: 39722,
                59819: 39726,
                59820: 39727,
                59821: 39730,
                59822: 39748,
                59823: 39747,
                59824: 39759,
                59825: 39757,
                59826: 39758,
                59827: 39761,
                59828: 39768,
                59829: 39796,
                59830: 39827,
                59831: 39811,
                59832: 39825,
                59833: 39830,
                59834: 39831,
                59835: 39839,
                59836: 39840,
                59837: 39848,
                59838: 39860,
                59839: 39872,
                59840: 39882,
                59841: 39865,
                59842: 39878,
                59843: 39887,
                59844: 39889,
                59845: 39890,
                59846: 39907,
                59847: 39906,
                59848: 39908,
                59849: 39892,
                59850: 39905,
                59851: 39994,
                59852: 39922,
                59853: 39921,
                59854: 39920,
                59855: 39957,
                59856: 39956,
                59857: 39945,
                59858: 39955,
                59859: 39948,
                59860: 39942,
                59861: 39944,
                59862: 39954,
                59863: 39946,
                59864: 39940,
                59865: 39982,
                59866: 39963,
                59867: 39973,
                59868: 39972,
                59869: 39969,
                59870: 39984,
                59871: 40007,
                59872: 39986,
                59873: 40006,
                59874: 39998,
                59875: 40026,
                59876: 40032,
                59877: 40039,
                59878: 40054,
                59879: 40056,
                59880: 40167,
                59881: 40172,
                59882: 40176,
                59883: 40201,
                59884: 40200,
                59885: 40171,
                59886: 40195,
                59887: 40198,
                59888: 40234,
                59889: 40230,
                59890: 40367,
                59891: 40227,
                59892: 40223,
                59893: 40260,
                59894: 40213,
                59895: 40210,
                59896: 40257,
                59897: 40255,
                59898: 40254,
                59899: 40262,
                59900: 40264,
                59968: 40285,
                59969: 40286,
                59970: 40292,
                59971: 40273,
                59972: 40272,
                59973: 40281,
                59974: 40306,
                59975: 40329,
                59976: 40327,
                59977: 40363,
                59978: 40303,
                59979: 40314,
                59980: 40346,
                59981: 40356,
                59982: 40361,
                59983: 40370,
                59984: 40388,
                59985: 40385,
                59986: 40379,
                59987: 40376,
                59988: 40378,
                59989: 40390,
                59990: 40399,
                59991: 40386,
                59992: 40409,
                59993: 40403,
                59994: 40440,
                59995: 40422,
                59996: 40429,
                59997: 40431,
                59998: 40445,
                59999: 40474,
                6e4: 40475,
                60001: 40478,
                60002: 40565,
                60003: 40569,
                60004: 40573,
                60005: 40577,
                60006: 40584,
                60007: 40587,
                60008: 40588,
                60009: 40594,
                60010: 40597,
                60011: 40593,
                60012: 40605,
                60013: 40613,
                60014: 40617,
                60015: 40632,
                60016: 40618,
                60017: 40621,
                60018: 38753,
                60019: 40652,
                60020: 40654,
                60021: 40655,
                60022: 40656,
                60023: 40660,
                60024: 40668,
                60025: 40670,
                60026: 40669,
                60027: 40672,
                60028: 40677,
                60029: 40680,
                60030: 40687,
                60032: 40692,
                60033: 40694,
                60034: 40695,
                60035: 40697,
                60036: 40699,
                60037: 40700,
                60038: 40701,
                60039: 40711,
                60040: 40712,
                60041: 30391,
                60042: 40725,
                60043: 40737,
                60044: 40748,
                60045: 40766,
                60046: 40778,
                60047: 40786,
                60048: 40788,
                60049: 40803,
                60050: 40799,
                60051: 40800,
                60052: 40801,
                60053: 40806,
                60054: 40807,
                60055: 40812,
                60056: 40810,
                60057: 40823,
                60058: 40818,
                60059: 40822,
                60060: 40853,
                60061: 40860,
                60062: 40864,
                60063: 22575,
                60064: 27079,
                60065: 36953,
                60066: 29796,
                60067: 20956,
                60068: 29081
              };
            }),
            /* 9 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var GenericGF_1 = __webpack_require__(1);
              var GenericGFPoly_1 = __webpack_require__(2);
              function runEuclideanAlgorithm(field, a, b, R) {
                var _a;
                if (a.degree() < b.degree()) {
                  _a = [b, a], a = _a[0], b = _a[1];
                }
                var rLast = a;
                var r = b;
                var tLast = field.zero;
                var t = field.one;
                while (r.degree() >= R / 2) {
                  var rLastLast = rLast;
                  var tLastLast = tLast;
                  rLast = r;
                  tLast = t;
                  if (rLast.isZero()) {
                    return null;
                  }
                  r = rLastLast;
                  var q = field.zero;
                  var denominatorLeadingTerm = rLast.getCoefficient(rLast.degree());
                  var dltInverse = field.inverse(denominatorLeadingTerm);
                  while (r.degree() >= rLast.degree() && !r.isZero()) {
                    var degreeDiff = r.degree() - rLast.degree();
                    var scale = field.multiply(r.getCoefficient(r.degree()), dltInverse);
                    q = q.addOrSubtract(field.buildMonomial(degreeDiff, scale));
                    r = r.addOrSubtract(rLast.multiplyByMonomial(degreeDiff, scale));
                  }
                  t = q.multiplyPoly(tLast).addOrSubtract(tLastLast);
                  if (r.degree() >= rLast.degree()) {
                    return null;
                  }
                }
                var sigmaTildeAtZero = t.getCoefficient(0);
                if (sigmaTildeAtZero === 0) {
                  return null;
                }
                var inverse = field.inverse(sigmaTildeAtZero);
                return [t.multiply(inverse), r.multiply(inverse)];
              }
              function findErrorLocations(field, errorLocator) {
                var numErrors = errorLocator.degree();
                if (numErrors === 1) {
                  return [errorLocator.getCoefficient(1)];
                }
                var result = new Array(numErrors);
                var errorCount = 0;
                for (var i = 1; i < field.size && errorCount < numErrors; i++) {
                  if (errorLocator.evaluateAt(i) === 0) {
                    result[errorCount] = field.inverse(i);
                    errorCount++;
                  }
                }
                if (errorCount !== numErrors) {
                  return null;
                }
                return result;
              }
              function findErrorMagnitudes(field, errorEvaluator, errorLocations) {
                var s = errorLocations.length;
                var result = new Array(s);
                for (var i = 0; i < s; i++) {
                  var xiInverse = field.inverse(errorLocations[i]);
                  var denominator = 1;
                  for (var j = 0; j < s; j++) {
                    if (i !== j) {
                      denominator = field.multiply(denominator, GenericGF_1.addOrSubtractGF(1, field.multiply(errorLocations[j], xiInverse)));
                    }
                  }
                  result[i] = field.multiply(errorEvaluator.evaluateAt(xiInverse), field.inverse(denominator));
                  if (field.generatorBase !== 0) {
                    result[i] = field.multiply(result[i], xiInverse);
                  }
                }
                return result;
              }
              function decode(bytes, twoS) {
                var outputBytes = new Uint8ClampedArray(bytes.length);
                outputBytes.set(bytes);
                var field = new GenericGF_1.default(285, 256, 0);
                var poly = new GenericGFPoly_1.default(field, outputBytes);
                var syndromeCoefficients = new Uint8ClampedArray(twoS);
                var error = false;
                for (var s = 0; s < twoS; s++) {
                  var evaluation = poly.evaluateAt(field.exp(s + field.generatorBase));
                  syndromeCoefficients[syndromeCoefficients.length - 1 - s] = evaluation;
                  if (evaluation !== 0) {
                    error = true;
                  }
                }
                if (!error) {
                  return outputBytes;
                }
                var syndrome = new GenericGFPoly_1.default(field, syndromeCoefficients);
                var sigmaOmega = runEuclideanAlgorithm(field, field.buildMonomial(twoS, 1), syndrome, twoS);
                if (sigmaOmega === null) {
                  return null;
                }
                var errorLocations = findErrorLocations(field, sigmaOmega[0]);
                if (errorLocations == null) {
                  return null;
                }
                var errorMagnitudes = findErrorMagnitudes(field, sigmaOmega[1], errorLocations);
                for (var i = 0; i < errorLocations.length; i++) {
                  var position = outputBytes.length - 1 - field.log(errorLocations[i]);
                  if (position < 0) {
                    return null;
                  }
                  outputBytes[position] = GenericGF_1.addOrSubtractGF(outputBytes[position], errorMagnitudes[i]);
                }
                return outputBytes;
              }
              exports2.decode = decode;
            }),
            /* 10 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              exports2.VERSIONS = [
                {
                  infoBits: null,
                  versionNumber: 1,
                  alignmentPatternCenters: [],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 7,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 19 }]
                    },
                    {
                      ecCodewordsPerBlock: 10,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 16 }]
                    },
                    {
                      ecCodewordsPerBlock: 13,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 13 }]
                    },
                    {
                      ecCodewordsPerBlock: 17,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 9 }]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 2,
                  alignmentPatternCenters: [6, 18],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 10,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 34 }]
                    },
                    {
                      ecCodewordsPerBlock: 16,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 28 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 22 }]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 16 }]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 3,
                  alignmentPatternCenters: [6, 22],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 15,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 55 }]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 44 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 17 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 13 }]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 4,
                  alignmentPatternCenters: [6, 26],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 80 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 32 }]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 24 }]
                    },
                    {
                      ecCodewordsPerBlock: 16,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 9 }]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 5,
                  alignmentPatternCenters: [6, 30],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 1, dataCodewordsPerBlock: 108 }]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 43 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 15 },
                        { numBlocks: 2, dataCodewordsPerBlock: 16 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 11 },
                        { numBlocks: 2, dataCodewordsPerBlock: 12 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: null,
                  versionNumber: 6,
                  alignmentPatternCenters: [6, 34],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 68 }]
                    },
                    {
                      ecCodewordsPerBlock: 16,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 27 }]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 19 }]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 15 }]
                    }
                  ]
                },
                {
                  infoBits: 31892,
                  versionNumber: 7,
                  alignmentPatternCenters: [6, 22, 38],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 78 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 31 }]
                    },
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 14 },
                        { numBlocks: 4, dataCodewordsPerBlock: 15 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 13 },
                        { numBlocks: 1, dataCodewordsPerBlock: 14 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 34236,
                  versionNumber: 8,
                  alignmentPatternCenters: [6, 24, 42],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 97 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 38 },
                        { numBlocks: 2, dataCodewordsPerBlock: 39 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 18 },
                        { numBlocks: 2, dataCodewordsPerBlock: 19 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 14 },
                        { numBlocks: 2, dataCodewordsPerBlock: 15 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 39577,
                  versionNumber: 9,
                  alignmentPatternCenters: [6, 26, 46],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [{ numBlocks: 2, dataCodewordsPerBlock: 116 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 36 },
                        { numBlocks: 2, dataCodewordsPerBlock: 37 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 16 },
                        { numBlocks: 4, dataCodewordsPerBlock: 17 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 12 },
                        { numBlocks: 4, dataCodewordsPerBlock: 13 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 42195,
                  versionNumber: 10,
                  alignmentPatternCenters: [6, 28, 50],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 18,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 68 },
                        { numBlocks: 2, dataCodewordsPerBlock: 69 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 43 },
                        { numBlocks: 1, dataCodewordsPerBlock: 44 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 19 },
                        { numBlocks: 2, dataCodewordsPerBlock: 20 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 15 },
                        { numBlocks: 2, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 48118,
                  versionNumber: 11,
                  alignmentPatternCenters: [6, 30, 54],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 81 }]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 1, dataCodewordsPerBlock: 50 },
                        { numBlocks: 4, dataCodewordsPerBlock: 51 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 22 },
                        { numBlocks: 4, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 12 },
                        { numBlocks: 8, dataCodewordsPerBlock: 13 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 51042,
                  versionNumber: 12,
                  alignmentPatternCenters: [6, 32, 58],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 92 },
                        { numBlocks: 2, dataCodewordsPerBlock: 93 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 36 },
                        { numBlocks: 2, dataCodewordsPerBlock: 37 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 20 },
                        { numBlocks: 6, dataCodewordsPerBlock: 21 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 14 },
                        { numBlocks: 4, dataCodewordsPerBlock: 15 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 55367,
                  versionNumber: 13,
                  alignmentPatternCenters: [6, 34, 62],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 4, dataCodewordsPerBlock: 107 }]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 37 },
                        { numBlocks: 1, dataCodewordsPerBlock: 38 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 20 },
                        { numBlocks: 4, dataCodewordsPerBlock: 21 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 12, dataCodewordsPerBlock: 11 },
                        { numBlocks: 4, dataCodewordsPerBlock: 12 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 58893,
                  versionNumber: 14,
                  alignmentPatternCenters: [6, 26, 46, 66],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 115 },
                        { numBlocks: 1, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 40 },
                        { numBlocks: 5, dataCodewordsPerBlock: 41 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 20,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 16 },
                        { numBlocks: 5, dataCodewordsPerBlock: 17 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 12 },
                        { numBlocks: 5, dataCodewordsPerBlock: 13 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 63784,
                  versionNumber: 15,
                  alignmentPatternCenters: [6, 26, 48, 70],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 22,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 87 },
                        { numBlocks: 1, dataCodewordsPerBlock: 88 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 41 },
                        { numBlocks: 5, dataCodewordsPerBlock: 42 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 24 },
                        { numBlocks: 7, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 12 },
                        { numBlocks: 7, dataCodewordsPerBlock: 13 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 68472,
                  versionNumber: 16,
                  alignmentPatternCenters: [6, 26, 50, 74],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 98 },
                        { numBlocks: 1, dataCodewordsPerBlock: 99 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 45 },
                        { numBlocks: 3, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [
                        { numBlocks: 15, dataCodewordsPerBlock: 19 },
                        { numBlocks: 2, dataCodewordsPerBlock: 20 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 15 },
                        { numBlocks: 13, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 70749,
                  versionNumber: 17,
                  alignmentPatternCenters: [6, 30, 54, 78],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 1, dataCodewordsPerBlock: 107 },
                        { numBlocks: 5, dataCodewordsPerBlock: 108 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 46 },
                        { numBlocks: 1, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 1, dataCodewordsPerBlock: 22 },
                        { numBlocks: 15, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 14 },
                        { numBlocks: 17, dataCodewordsPerBlock: 15 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 76311,
                  versionNumber: 18,
                  alignmentPatternCenters: [6, 30, 56, 82],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 120 },
                        { numBlocks: 1, dataCodewordsPerBlock: 121 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 9, dataCodewordsPerBlock: 43 },
                        { numBlocks: 4, dataCodewordsPerBlock: 44 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 22 },
                        { numBlocks: 1, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 14 },
                        { numBlocks: 19, dataCodewordsPerBlock: 15 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 79154,
                  versionNumber: 19,
                  alignmentPatternCenters: [6, 30, 58, 86],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 113 },
                        { numBlocks: 4, dataCodewordsPerBlock: 114 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 44 },
                        { numBlocks: 11, dataCodewordsPerBlock: 45 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 21 },
                        { numBlocks: 4, dataCodewordsPerBlock: 22 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 9, dataCodewordsPerBlock: 13 },
                        { numBlocks: 16, dataCodewordsPerBlock: 14 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 84390,
                  versionNumber: 20,
                  alignmentPatternCenters: [6, 34, 62, 90],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 107 },
                        { numBlocks: 5, dataCodewordsPerBlock: 108 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 41 },
                        { numBlocks: 13, dataCodewordsPerBlock: 42 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 15, dataCodewordsPerBlock: 24 },
                        { numBlocks: 5, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 15, dataCodewordsPerBlock: 15 },
                        { numBlocks: 10, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 87683,
                  versionNumber: 21,
                  alignmentPatternCenters: [6, 28, 50, 72, 94],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 116 },
                        { numBlocks: 4, dataCodewordsPerBlock: 117 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [{ numBlocks: 17, dataCodewordsPerBlock: 42 }]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 22 },
                        { numBlocks: 6, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 16 },
                        { numBlocks: 6, dataCodewordsPerBlock: 17 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 92361,
                  versionNumber: 22,
                  alignmentPatternCenters: [6, 26, 50, 74, 98],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 111 },
                        { numBlocks: 7, dataCodewordsPerBlock: 112 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [{ numBlocks: 17, dataCodewordsPerBlock: 46 }]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 24 },
                        { numBlocks: 16, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 24,
                      ecBlocks: [{ numBlocks: 34, dataCodewordsPerBlock: 13 }]
                    }
                  ]
                },
                {
                  infoBits: 96236,
                  versionNumber: 23,
                  alignmentPatternCenters: [6, 30, 54, 74, 102],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 121 },
                        { numBlocks: 5, dataCodewordsPerBlock: 122 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 47 },
                        { numBlocks: 14, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 24 },
                        { numBlocks: 14, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 16, dataCodewordsPerBlock: 15 },
                        { numBlocks: 14, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 102084,
                  versionNumber: 24,
                  alignmentPatternCenters: [6, 28, 54, 80, 106],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 117 },
                        { numBlocks: 4, dataCodewordsPerBlock: 118 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 45 },
                        { numBlocks: 14, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 24 },
                        { numBlocks: 16, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 30, dataCodewordsPerBlock: 16 },
                        { numBlocks: 2, dataCodewordsPerBlock: 17 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 102881,
                  versionNumber: 25,
                  alignmentPatternCenters: [6, 32, 58, 84, 110],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 26,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 106 },
                        { numBlocks: 4, dataCodewordsPerBlock: 107 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 47 },
                        { numBlocks: 13, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 24 },
                        { numBlocks: 22, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 22, dataCodewordsPerBlock: 15 },
                        { numBlocks: 13, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 110507,
                  versionNumber: 26,
                  alignmentPatternCenters: [6, 30, 58, 86, 114],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 114 },
                        { numBlocks: 2, dataCodewordsPerBlock: 115 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 46 },
                        { numBlocks: 4, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 28, dataCodewordsPerBlock: 22 },
                        { numBlocks: 6, dataCodewordsPerBlock: 23 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 33, dataCodewordsPerBlock: 16 },
                        { numBlocks: 4, dataCodewordsPerBlock: 17 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 110734,
                  versionNumber: 27,
                  alignmentPatternCenters: [6, 34, 62, 90, 118],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 122 },
                        { numBlocks: 4, dataCodewordsPerBlock: 123 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 22, dataCodewordsPerBlock: 45 },
                        { numBlocks: 3, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 8, dataCodewordsPerBlock: 23 },
                        { numBlocks: 26, dataCodewordsPerBlock: 24 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 12, dataCodewordsPerBlock: 15 },
                        { numBlocks: 28, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 117786,
                  versionNumber: 28,
                  alignmentPatternCenters: [6, 26, 50, 74, 98, 122],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 117 },
                        { numBlocks: 10, dataCodewordsPerBlock: 118 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 3, dataCodewordsPerBlock: 45 },
                        { numBlocks: 23, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 24 },
                        { numBlocks: 31, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 15 },
                        { numBlocks: 31, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 119615,
                  versionNumber: 29,
                  alignmentPatternCenters: [6, 30, 54, 78, 102, 126],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 7, dataCodewordsPerBlock: 116 },
                        { numBlocks: 7, dataCodewordsPerBlock: 117 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 21, dataCodewordsPerBlock: 45 },
                        { numBlocks: 7, dataCodewordsPerBlock: 46 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 1, dataCodewordsPerBlock: 23 },
                        { numBlocks: 37, dataCodewordsPerBlock: 24 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 15 },
                        { numBlocks: 26, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 126325,
                  versionNumber: 30,
                  alignmentPatternCenters: [6, 26, 52, 78, 104, 130],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 5, dataCodewordsPerBlock: 115 },
                        { numBlocks: 10, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 47 },
                        { numBlocks: 10, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 15, dataCodewordsPerBlock: 24 },
                        { numBlocks: 25, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 23, dataCodewordsPerBlock: 15 },
                        { numBlocks: 25, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 127568,
                  versionNumber: 31,
                  alignmentPatternCenters: [6, 30, 56, 82, 108, 134],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 13, dataCodewordsPerBlock: 115 },
                        { numBlocks: 3, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 46 },
                        { numBlocks: 29, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 42, dataCodewordsPerBlock: 24 },
                        { numBlocks: 1, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 23, dataCodewordsPerBlock: 15 },
                        { numBlocks: 28, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 133589,
                  versionNumber: 32,
                  alignmentPatternCenters: [6, 34, 60, 86, 112, 138],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [{ numBlocks: 17, dataCodewordsPerBlock: 115 }]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 46 },
                        { numBlocks: 23, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 24 },
                        { numBlocks: 35, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 15 },
                        { numBlocks: 35, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 136944,
                  versionNumber: 33,
                  alignmentPatternCenters: [6, 30, 58, 86, 114, 142],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 115 },
                        { numBlocks: 1, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 14, dataCodewordsPerBlock: 46 },
                        { numBlocks: 21, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 29, dataCodewordsPerBlock: 24 },
                        { numBlocks: 19, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 11, dataCodewordsPerBlock: 15 },
                        { numBlocks: 46, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 141498,
                  versionNumber: 34,
                  alignmentPatternCenters: [6, 34, 62, 90, 118, 146],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 13, dataCodewordsPerBlock: 115 },
                        { numBlocks: 6, dataCodewordsPerBlock: 116 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 14, dataCodewordsPerBlock: 46 },
                        { numBlocks: 23, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 44, dataCodewordsPerBlock: 24 },
                        { numBlocks: 7, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 59, dataCodewordsPerBlock: 16 },
                        { numBlocks: 1, dataCodewordsPerBlock: 17 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 145311,
                  versionNumber: 35,
                  alignmentPatternCenters: [6, 30, 54, 78, 102, 126, 150],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 12, dataCodewordsPerBlock: 121 },
                        { numBlocks: 7, dataCodewordsPerBlock: 122 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 12, dataCodewordsPerBlock: 47 },
                        { numBlocks: 26, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 39, dataCodewordsPerBlock: 24 },
                        { numBlocks: 14, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 22, dataCodewordsPerBlock: 15 },
                        { numBlocks: 41, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 150283,
                  versionNumber: 36,
                  alignmentPatternCenters: [6, 24, 50, 76, 102, 128, 154],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 121 },
                        { numBlocks: 14, dataCodewordsPerBlock: 122 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 6, dataCodewordsPerBlock: 47 },
                        { numBlocks: 34, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 46, dataCodewordsPerBlock: 24 },
                        { numBlocks: 10, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 2, dataCodewordsPerBlock: 15 },
                        { numBlocks: 64, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 152622,
                  versionNumber: 37,
                  alignmentPatternCenters: [6, 28, 54, 80, 106, 132, 158],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 17, dataCodewordsPerBlock: 122 },
                        { numBlocks: 4, dataCodewordsPerBlock: 123 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 29, dataCodewordsPerBlock: 46 },
                        { numBlocks: 14, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 49, dataCodewordsPerBlock: 24 },
                        { numBlocks: 10, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 24, dataCodewordsPerBlock: 15 },
                        { numBlocks: 46, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 158308,
                  versionNumber: 38,
                  alignmentPatternCenters: [6, 32, 58, 84, 110, 136, 162],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 4, dataCodewordsPerBlock: 122 },
                        { numBlocks: 18, dataCodewordsPerBlock: 123 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 13, dataCodewordsPerBlock: 46 },
                        { numBlocks: 32, dataCodewordsPerBlock: 47 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 48, dataCodewordsPerBlock: 24 },
                        { numBlocks: 14, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 42, dataCodewordsPerBlock: 15 },
                        { numBlocks: 32, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 161089,
                  versionNumber: 39,
                  alignmentPatternCenters: [6, 26, 54, 82, 110, 138, 166],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 20, dataCodewordsPerBlock: 117 },
                        { numBlocks: 4, dataCodewordsPerBlock: 118 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 40, dataCodewordsPerBlock: 47 },
                        { numBlocks: 7, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 43, dataCodewordsPerBlock: 24 },
                        { numBlocks: 22, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 10, dataCodewordsPerBlock: 15 },
                        { numBlocks: 67, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                },
                {
                  infoBits: 167017,
                  versionNumber: 40,
                  alignmentPatternCenters: [6, 30, 58, 86, 114, 142, 170],
                  errorCorrectionLevels: [
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 19, dataCodewordsPerBlock: 118 },
                        { numBlocks: 6, dataCodewordsPerBlock: 119 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 28,
                      ecBlocks: [
                        { numBlocks: 18, dataCodewordsPerBlock: 47 },
                        { numBlocks: 31, dataCodewordsPerBlock: 48 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 34, dataCodewordsPerBlock: 24 },
                        { numBlocks: 34, dataCodewordsPerBlock: 25 }
                      ]
                    },
                    {
                      ecCodewordsPerBlock: 30,
                      ecBlocks: [
                        { numBlocks: 20, dataCodewordsPerBlock: 15 },
                        { numBlocks: 61, dataCodewordsPerBlock: 16 }
                      ]
                    }
                  ]
                }
              ];
            }),
            /* 11 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var BitMatrix_1 = __webpack_require__(0);
              function squareToQuadrilateral(p1, p2, p3, p4) {
                var dx3 = p1.x - p2.x + p3.x - p4.x;
                var dy3 = p1.y - p2.y + p3.y - p4.y;
                if (dx3 === 0 && dy3 === 0) {
                  return {
                    a11: p2.x - p1.x,
                    a12: p2.y - p1.y,
                    a13: 0,
                    a21: p3.x - p2.x,
                    a22: p3.y - p2.y,
                    a23: 0,
                    a31: p1.x,
                    a32: p1.y,
                    a33: 1
                  };
                } else {
                  var dx1 = p2.x - p3.x;
                  var dx2 = p4.x - p3.x;
                  var dy1 = p2.y - p3.y;
                  var dy2 = p4.y - p3.y;
                  var denominator = dx1 * dy2 - dx2 * dy1;
                  var a13 = (dx3 * dy2 - dx2 * dy3) / denominator;
                  var a23 = (dx1 * dy3 - dx3 * dy1) / denominator;
                  return {
                    a11: p2.x - p1.x + a13 * p2.x,
                    a12: p2.y - p1.y + a13 * p2.y,
                    a13,
                    a21: p4.x - p1.x + a23 * p4.x,
                    a22: p4.y - p1.y + a23 * p4.y,
                    a23,
                    a31: p1.x,
                    a32: p1.y,
                    a33: 1
                  };
                }
              }
              function quadrilateralToSquare(p1, p2, p3, p4) {
                var sToQ = squareToQuadrilateral(p1, p2, p3, p4);
                return {
                  a11: sToQ.a22 * sToQ.a33 - sToQ.a23 * sToQ.a32,
                  a12: sToQ.a13 * sToQ.a32 - sToQ.a12 * sToQ.a33,
                  a13: sToQ.a12 * sToQ.a23 - sToQ.a13 * sToQ.a22,
                  a21: sToQ.a23 * sToQ.a31 - sToQ.a21 * sToQ.a33,
                  a22: sToQ.a11 * sToQ.a33 - sToQ.a13 * sToQ.a31,
                  a23: sToQ.a13 * sToQ.a21 - sToQ.a11 * sToQ.a23,
                  a31: sToQ.a21 * sToQ.a32 - sToQ.a22 * sToQ.a31,
                  a32: sToQ.a12 * sToQ.a31 - sToQ.a11 * sToQ.a32,
                  a33: sToQ.a11 * sToQ.a22 - sToQ.a12 * sToQ.a21
                };
              }
              function times(a, b) {
                return {
                  a11: a.a11 * b.a11 + a.a21 * b.a12 + a.a31 * b.a13,
                  a12: a.a12 * b.a11 + a.a22 * b.a12 + a.a32 * b.a13,
                  a13: a.a13 * b.a11 + a.a23 * b.a12 + a.a33 * b.a13,
                  a21: a.a11 * b.a21 + a.a21 * b.a22 + a.a31 * b.a23,
                  a22: a.a12 * b.a21 + a.a22 * b.a22 + a.a32 * b.a23,
                  a23: a.a13 * b.a21 + a.a23 * b.a22 + a.a33 * b.a23,
                  a31: a.a11 * b.a31 + a.a21 * b.a32 + a.a31 * b.a33,
                  a32: a.a12 * b.a31 + a.a22 * b.a32 + a.a32 * b.a33,
                  a33: a.a13 * b.a31 + a.a23 * b.a32 + a.a33 * b.a33
                };
              }
              function extract(image, location) {
                var qToS = quadrilateralToSquare({ x: 3.5, y: 3.5 }, { x: location.dimension - 3.5, y: 3.5 }, { x: location.dimension - 6.5, y: location.dimension - 6.5 }, { x: 3.5, y: location.dimension - 3.5 });
                var sToQ = squareToQuadrilateral(location.topLeft, location.topRight, location.alignmentPattern, location.bottomLeft);
                var transform = times(sToQ, qToS);
                var matrix = BitMatrix_1.BitMatrix.createEmpty(location.dimension, location.dimension);
                var mappingFunction = function(x2, y2) {
                  var denominator = transform.a13 * x2 + transform.a23 * y2 + transform.a33;
                  return {
                    x: (transform.a11 * x2 + transform.a21 * y2 + transform.a31) / denominator,
                    y: (transform.a12 * x2 + transform.a22 * y2 + transform.a32) / denominator
                  };
                };
                for (var y = 0; y < location.dimension; y++) {
                  for (var x = 0; x < location.dimension; x++) {
                    var xValue = x + 0.5;
                    var yValue = y + 0.5;
                    var sourcePixel = mappingFunction(xValue, yValue);
                    matrix.set(x, y, image.get(Math.floor(sourcePixel.x), Math.floor(sourcePixel.y)));
                  }
                }
                return {
                  matrix,
                  mappingFunction
                };
              }
              exports2.extract = extract;
            }),
            /* 12 */
            /***/
            (function(module2, exports2, __webpack_require__) {
              "use strict";
              Object.defineProperty(exports2, "__esModule", { value: true });
              var MAX_FINDERPATTERNS_TO_SEARCH = 4;
              var MIN_QUAD_RATIO = 0.5;
              var MAX_QUAD_RATIO = 1.5;
              var distance = function(a, b) {
                return Math.sqrt(Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2));
              };
              function sum(values) {
                return values.reduce(function(a, b) {
                  return a + b;
                });
              }
              function reorderFinderPatterns(pattern1, pattern2, pattern3) {
                var _a, _b, _c, _d;
                var oneTwoDistance = distance(pattern1, pattern2);
                var twoThreeDistance = distance(pattern2, pattern3);
                var oneThreeDistance = distance(pattern1, pattern3);
                var bottomLeft;
                var topLeft;
                var topRight;
                if (twoThreeDistance >= oneTwoDistance && twoThreeDistance >= oneThreeDistance) {
                  _a = [pattern2, pattern1, pattern3], bottomLeft = _a[0], topLeft = _a[1], topRight = _a[2];
                } else if (oneThreeDistance >= twoThreeDistance && oneThreeDistance >= oneTwoDistance) {
                  _b = [pattern1, pattern2, pattern3], bottomLeft = _b[0], topLeft = _b[1], topRight = _b[2];
                } else {
                  _c = [pattern1, pattern3, pattern2], bottomLeft = _c[0], topLeft = _c[1], topRight = _c[2];
                }
                if ((topRight.x - topLeft.x) * (bottomLeft.y - topLeft.y) - (topRight.y - topLeft.y) * (bottomLeft.x - topLeft.x) < 0) {
                  _d = [topRight, bottomLeft], bottomLeft = _d[0], topRight = _d[1];
                }
                return { bottomLeft, topLeft, topRight };
              }
              function computeDimension(topLeft, topRight, bottomLeft, matrix) {
                var moduleSize = (sum(countBlackWhiteRun(topLeft, bottomLeft, matrix, 5)) / 7 + // Divide by 7 since the ratio is 1:1:3:1:1
                sum(countBlackWhiteRun(topLeft, topRight, matrix, 5)) / 7 + sum(countBlackWhiteRun(bottomLeft, topLeft, matrix, 5)) / 7 + sum(countBlackWhiteRun(topRight, topLeft, matrix, 5)) / 7) / 4;
                if (moduleSize < 1) {
                  throw new Error("Invalid module size");
                }
                var topDimension = Math.round(distance(topLeft, topRight) / moduleSize);
                var sideDimension = Math.round(distance(topLeft, bottomLeft) / moduleSize);
                var dimension = Math.floor((topDimension + sideDimension) / 2) + 7;
                switch (dimension % 4) {
                  case 0:
                    dimension++;
                    break;
                  case 2:
                    dimension--;
                    break;
                }
                return { dimension, moduleSize };
              }
              function countBlackWhiteRunTowardsPoint(origin, end, matrix, length) {
                var switchPoints = [{ x: Math.floor(origin.x), y: Math.floor(origin.y) }];
                var steep = Math.abs(end.y - origin.y) > Math.abs(end.x - origin.x);
                var fromX;
                var fromY;
                var toX;
                var toY;
                if (steep) {
                  fromX = Math.floor(origin.y);
                  fromY = Math.floor(origin.x);
                  toX = Math.floor(end.y);
                  toY = Math.floor(end.x);
                } else {
                  fromX = Math.floor(origin.x);
                  fromY = Math.floor(origin.y);
                  toX = Math.floor(end.x);
                  toY = Math.floor(end.y);
                }
                var dx = Math.abs(toX - fromX);
                var dy = Math.abs(toY - fromY);
                var error = Math.floor(-dx / 2);
                var xStep = fromX < toX ? 1 : -1;
                var yStep = fromY < toY ? 1 : -1;
                var currentPixel = true;
                for (var x = fromX, y = fromY; x !== toX + xStep; x += xStep) {
                  var realX = steep ? y : x;
                  var realY = steep ? x : y;
                  if (matrix.get(realX, realY) !== currentPixel) {
                    currentPixel = !currentPixel;
                    switchPoints.push({ x: realX, y: realY });
                    if (switchPoints.length === length + 1) {
                      break;
                    }
                  }
                  error += dy;
                  if (error > 0) {
                    if (y === toY) {
                      break;
                    }
                    y += yStep;
                    error -= dx;
                  }
                }
                var distances = [];
                for (var i = 0; i < length; i++) {
                  if (switchPoints[i] && switchPoints[i + 1]) {
                    distances.push(distance(switchPoints[i], switchPoints[i + 1]));
                  } else {
                    distances.push(0);
                  }
                }
                return distances;
              }
              function countBlackWhiteRun(origin, end, matrix, length) {
                var _a;
                var rise = end.y - origin.y;
                var run = end.x - origin.x;
                var towardsEnd = countBlackWhiteRunTowardsPoint(origin, end, matrix, Math.ceil(length / 2));
                var awayFromEnd = countBlackWhiteRunTowardsPoint(origin, { x: origin.x - run, y: origin.y - rise }, matrix, Math.ceil(length / 2));
                var middleValue = towardsEnd.shift() + awayFromEnd.shift() - 1;
                return (_a = awayFromEnd.concat(middleValue)).concat.apply(_a, towardsEnd);
              }
              function scoreBlackWhiteRun(sequence, ratios) {
                var averageSize = sum(sequence) / sum(ratios);
                var error = 0;
                ratios.forEach(function(ratio, i) {
                  error += Math.pow(sequence[i] - ratio * averageSize, 2);
                });
                return { averageSize, error };
              }
              function scorePattern(point, ratios, matrix) {
                try {
                  var horizontalRun = countBlackWhiteRun(point, { x: -1, y: point.y }, matrix, ratios.length);
                  var verticalRun = countBlackWhiteRun(point, { x: point.x, y: -1 }, matrix, ratios.length);
                  var topLeftPoint = {
                    x: Math.max(0, point.x - point.y) - 1,
                    y: Math.max(0, point.y - point.x) - 1
                  };
                  var topLeftBottomRightRun = countBlackWhiteRun(point, topLeftPoint, matrix, ratios.length);
                  var bottomLeftPoint = {
                    x: Math.min(matrix.width, point.x + point.y) + 1,
                    y: Math.min(matrix.height, point.y + point.x) + 1
                  };
                  var bottomLeftTopRightRun = countBlackWhiteRun(point, bottomLeftPoint, matrix, ratios.length);
                  var horzError = scoreBlackWhiteRun(horizontalRun, ratios);
                  var vertError = scoreBlackWhiteRun(verticalRun, ratios);
                  var diagDownError = scoreBlackWhiteRun(topLeftBottomRightRun, ratios);
                  var diagUpError = scoreBlackWhiteRun(bottomLeftTopRightRun, ratios);
                  var ratioError = Math.sqrt(horzError.error * horzError.error + vertError.error * vertError.error + diagDownError.error * diagDownError.error + diagUpError.error * diagUpError.error);
                  var avgSize = (horzError.averageSize + vertError.averageSize + diagDownError.averageSize + diagUpError.averageSize) / 4;
                  var sizeError = (Math.pow(horzError.averageSize - avgSize, 2) + Math.pow(vertError.averageSize - avgSize, 2) + Math.pow(diagDownError.averageSize - avgSize, 2) + Math.pow(diagUpError.averageSize - avgSize, 2)) / avgSize;
                  return ratioError + sizeError;
                } catch (_a) {
                  return Infinity;
                }
              }
              function recenterLocation(matrix, p) {
                var leftX = Math.round(p.x);
                while (matrix.get(leftX, Math.round(p.y))) {
                  leftX--;
                }
                var rightX = Math.round(p.x);
                while (matrix.get(rightX, Math.round(p.y))) {
                  rightX++;
                }
                var x = (leftX + rightX) / 2;
                var topY = Math.round(p.y);
                while (matrix.get(Math.round(x), topY)) {
                  topY--;
                }
                var bottomY = Math.round(p.y);
                while (matrix.get(Math.round(x), bottomY)) {
                  bottomY++;
                }
                var y = (topY + bottomY) / 2;
                return { x, y };
              }
              function locate(matrix) {
                var finderPatternQuads = [];
                var activeFinderPatternQuads = [];
                var alignmentPatternQuads = [];
                var activeAlignmentPatternQuads = [];
                var _loop_1 = function(y2) {
                  var length_1 = 0;
                  var lastBit = false;
                  var scans = [0, 0, 0, 0, 0];
                  var _loop_2 = function(x2) {
                    var v = matrix.get(x2, y2);
                    if (v === lastBit) {
                      length_1++;
                    } else {
                      scans = [scans[1], scans[2], scans[3], scans[4], length_1];
                      length_1 = 1;
                      lastBit = v;
                      var averageFinderPatternBlocksize = sum(scans) / 7;
                      var validFinderPattern = Math.abs(scans[0] - averageFinderPatternBlocksize) < averageFinderPatternBlocksize && Math.abs(scans[1] - averageFinderPatternBlocksize) < averageFinderPatternBlocksize && Math.abs(scans[2] - 3 * averageFinderPatternBlocksize) < 3 * averageFinderPatternBlocksize && Math.abs(scans[3] - averageFinderPatternBlocksize) < averageFinderPatternBlocksize && Math.abs(scans[4] - averageFinderPatternBlocksize) < averageFinderPatternBlocksize && !v;
                      var averageAlignmentPatternBlocksize = sum(scans.slice(-3)) / 3;
                      var validAlignmentPattern = Math.abs(scans[2] - averageAlignmentPatternBlocksize) < averageAlignmentPatternBlocksize && Math.abs(scans[3] - averageAlignmentPatternBlocksize) < averageAlignmentPatternBlocksize && Math.abs(scans[4] - averageAlignmentPatternBlocksize) < averageAlignmentPatternBlocksize && v;
                      if (validFinderPattern) {
                        var endX_1 = x2 - scans[3] - scans[4];
                        var startX_1 = endX_1 - scans[2];
                        var line = { startX: startX_1, endX: endX_1, y: y2 };
                        var matchingQuads = activeFinderPatternQuads.filter(function(q) {
                          return startX_1 >= q.bottom.startX && startX_1 <= q.bottom.endX || endX_1 >= q.bottom.startX && startX_1 <= q.bottom.endX || startX_1 <= q.bottom.startX && endX_1 >= q.bottom.endX && (scans[2] / (q.bottom.endX - q.bottom.startX) < MAX_QUAD_RATIO && scans[2] / (q.bottom.endX - q.bottom.startX) > MIN_QUAD_RATIO);
                        });
                        if (matchingQuads.length > 0) {
                          matchingQuads[0].bottom = line;
                        } else {
                          activeFinderPatternQuads.push({ top: line, bottom: line });
                        }
                      }
                      if (validAlignmentPattern) {
                        var endX_2 = x2 - scans[4];
                        var startX_2 = endX_2 - scans[3];
                        var line = { startX: startX_2, y: y2, endX: endX_2 };
                        var matchingQuads = activeAlignmentPatternQuads.filter(function(q) {
                          return startX_2 >= q.bottom.startX && startX_2 <= q.bottom.endX || endX_2 >= q.bottom.startX && startX_2 <= q.bottom.endX || startX_2 <= q.bottom.startX && endX_2 >= q.bottom.endX && (scans[2] / (q.bottom.endX - q.bottom.startX) < MAX_QUAD_RATIO && scans[2] / (q.bottom.endX - q.bottom.startX) > MIN_QUAD_RATIO);
                        });
                        if (matchingQuads.length > 0) {
                          matchingQuads[0].bottom = line;
                        } else {
                          activeAlignmentPatternQuads.push({ top: line, bottom: line });
                        }
                      }
                    }
                  };
                  for (var x = -1; x <= matrix.width; x++) {
                    _loop_2(x);
                  }
                  finderPatternQuads.push.apply(finderPatternQuads, activeFinderPatternQuads.filter(function(q) {
                    return q.bottom.y !== y2 && q.bottom.y - q.top.y >= 2;
                  }));
                  activeFinderPatternQuads = activeFinderPatternQuads.filter(function(q) {
                    return q.bottom.y === y2;
                  });
                  alignmentPatternQuads.push.apply(alignmentPatternQuads, activeAlignmentPatternQuads.filter(function(q) {
                    return q.bottom.y !== y2;
                  }));
                  activeAlignmentPatternQuads = activeAlignmentPatternQuads.filter(function(q) {
                    return q.bottom.y === y2;
                  });
                };
                for (var y = 0; y <= matrix.height; y++) {
                  _loop_1(y);
                }
                finderPatternQuads.push.apply(finderPatternQuads, activeFinderPatternQuads.filter(function(q) {
                  return q.bottom.y - q.top.y >= 2;
                }));
                alignmentPatternQuads.push.apply(alignmentPatternQuads, activeAlignmentPatternQuads);
                var finderPatternGroups = finderPatternQuads.filter(function(q) {
                  return q.bottom.y - q.top.y >= 2;
                }).map(function(q) {
                  var x = (q.top.startX + q.top.endX + q.bottom.startX + q.bottom.endX) / 4;
                  var y2 = (q.top.y + q.bottom.y + 1) / 2;
                  if (!matrix.get(Math.round(x), Math.round(y2))) {
                    return;
                  }
                  var lengths = [q.top.endX - q.top.startX, q.bottom.endX - q.bottom.startX, q.bottom.y - q.top.y + 1];
                  var size = sum(lengths) / lengths.length;
                  var score = scorePattern({ x: Math.round(x), y: Math.round(y2) }, [1, 1, 3, 1, 1], matrix);
                  return { score, x, y: y2, size };
                }).filter(function(q) {
                  return !!q;
                }).sort(function(a, b) {
                  return a.score - b.score;
                }).map(function(point, i, finderPatterns) {
                  if (i > MAX_FINDERPATTERNS_TO_SEARCH) {
                    return null;
                  }
                  var otherPoints = finderPatterns.filter(function(p, ii) {
                    return i !== ii;
                  }).map(function(p) {
                    return { x: p.x, y: p.y, score: p.score + Math.pow(p.size - point.size, 2) / point.size, size: p.size };
                  }).sort(function(a, b) {
                    return a.score - b.score;
                  });
                  if (otherPoints.length < 2) {
                    return null;
                  }
                  var score = point.score + otherPoints[0].score + otherPoints[1].score;
                  return { points: [point].concat(otherPoints.slice(0, 2)), score };
                }).filter(function(q) {
                  return !!q;
                }).sort(function(a, b) {
                  return a.score - b.score;
                });
                if (finderPatternGroups.length === 0) {
                  return null;
                }
                var _a = reorderFinderPatterns(finderPatternGroups[0].points[0], finderPatternGroups[0].points[1], finderPatternGroups[0].points[2]), topRight = _a.topRight, topLeft = _a.topLeft, bottomLeft = _a.bottomLeft;
                var alignment = findAlignmentPattern(matrix, alignmentPatternQuads, topRight, topLeft, bottomLeft);
                var result = [];
                if (alignment) {
                  result.push({
                    alignmentPattern: { x: alignment.alignmentPattern.x, y: alignment.alignmentPattern.y },
                    bottomLeft: { x: bottomLeft.x, y: bottomLeft.y },
                    dimension: alignment.dimension,
                    topLeft: { x: topLeft.x, y: topLeft.y },
                    topRight: { x: topRight.x, y: topRight.y }
                  });
                }
                var midTopRight = recenterLocation(matrix, topRight);
                var midTopLeft = recenterLocation(matrix, topLeft);
                var midBottomLeft = recenterLocation(matrix, bottomLeft);
                var centeredAlignment = findAlignmentPattern(matrix, alignmentPatternQuads, midTopRight, midTopLeft, midBottomLeft);
                if (centeredAlignment) {
                  result.push({
                    alignmentPattern: { x: centeredAlignment.alignmentPattern.x, y: centeredAlignment.alignmentPattern.y },
                    bottomLeft: { x: midBottomLeft.x, y: midBottomLeft.y },
                    topLeft: { x: midTopLeft.x, y: midTopLeft.y },
                    topRight: { x: midTopRight.x, y: midTopRight.y },
                    dimension: centeredAlignment.dimension
                  });
                }
                if (result.length === 0) {
                  return null;
                }
                return result;
              }
              exports2.locate = locate;
              function findAlignmentPattern(matrix, alignmentPatternQuads, topRight, topLeft, bottomLeft) {
                var _a;
                var dimension;
                var moduleSize;
                try {
                  _a = computeDimension(topLeft, topRight, bottomLeft, matrix), dimension = _a.dimension, moduleSize = _a.moduleSize;
                } catch (e) {
                  return null;
                }
                var bottomRightFinderPattern = {
                  x: topRight.x - topLeft.x + bottomLeft.x,
                  y: topRight.y - topLeft.y + bottomLeft.y
                };
                var modulesBetweenFinderPatterns = (distance(topLeft, bottomLeft) + distance(topLeft, topRight)) / 2 / moduleSize;
                var correctionToTopLeft = 1 - 3 / modulesBetweenFinderPatterns;
                var expectedAlignmentPattern = {
                  x: topLeft.x + correctionToTopLeft * (bottomRightFinderPattern.x - topLeft.x),
                  y: topLeft.y + correctionToTopLeft * (bottomRightFinderPattern.y - topLeft.y)
                };
                var alignmentPatterns = alignmentPatternQuads.map(function(q) {
                  var x = (q.top.startX + q.top.endX + q.bottom.startX + q.bottom.endX) / 4;
                  var y = (q.top.y + q.bottom.y + 1) / 2;
                  if (!matrix.get(Math.floor(x), Math.floor(y))) {
                    return;
                  }
                  var sizeScore = scorePattern({ x: Math.floor(x), y: Math.floor(y) }, [1, 1, 1], matrix);
                  var score = sizeScore + distance({ x, y }, expectedAlignmentPattern);
                  return { x, y, score };
                }).filter(function(v) {
                  return !!v;
                }).sort(function(a, b) {
                  return a.score - b.score;
                });
                var alignmentPattern = modulesBetweenFinderPatterns >= 15 && alignmentPatterns.length ? alignmentPatterns[0] : expectedAlignmentPattern;
                return { alignmentPattern, dimension };
              }
            })
            /******/
          ])["default"]
        );
      });
    }
  });

  // src/entries/background.js
  var background_exports = {};
  __export(background_exports, {
    API: () => API
  });

  // src/domain/download/limits.js
  var STRONG_MATCH_MS = 1e4;
  var STRONG_RECENT_MS = 2500;
  var STRONG_MAX = 12;
  var GESTURE_FRESH_MS = 4e3;
  var GESTURE_ANALYSIS_MS = 1500;
  var AUTH_GESTURE_TTL_MS = 2500;
  var NAV_INTENT_MS = 1e4;
  var GRACE_MS = 500;
  var GRACE_MAX = 3;
  var GESTURE_KEEP_MS = 1e4;
  var GRANT_KEEP_MS = 6 * 3600 * 1e3;
  var PENDING_KEEP_MS = 6e5;
  var AUTH_PASS_TTL_MS = 15e3;
  var SITE_FIRST_MAX = 2e3;
  var SITE_FIRST_TTL = 180 * 24 * 3600 * 1e3;

  // src/data/psl.js
  var PSL_RULES = "!city.kawasaki.jp !city.kitakyushu.jp !city.kobe.jp !city.nagoya.jp !city.sapporo.jp !city.sendai.jp !city.yokohama.jp !www.ck *.001.test.code-builder-stg.platform.salesforce.com *.0e.vc *.0emm.com *.2na.am *.aa.crm.dev *.ab.crm.dev *.ac.crm.dev *.ad.crm.dev *.advisor.ws *.ae.crm.dev *.af-south-1.airflow.amazonaws.com *.af-south-1.rds.amazonaws.com *.af.crm.dev *.airflow.af-south-1.on.aws *.airflow.ap-east-1.on.aws *.airflow.ap-northeast-1.on.aws *.airflow.ap-northeast-2.on.aws *.airflow.ap-northeast-3.on.aws *.airflow.ap-south-1.on.aws *.airflow.ap-south-2.on.aws *.airflow.ap-southeast-1.on.aws *.airflow.ap-southeast-2.on.aws *.airflow.ap-southeast-3.on.aws *.airflow.ap-southeast-4.on.aws *.airflow.ap-southeast-5.on.aws *.airflow.ap-southeast-7.on.aws *.airflow.ca-central-1.on.aws *.airflow.ca-west-1.on.aws *.airflow.cn-north-1.on.amazonwebservices.com.cn *.airflow.cn-northwest-1.on.amazonwebservices.com.cn *.airflow.eu-central-1.on.aws *.airflow.eu-central-2.on.aws *.airflow.eu-north-1.on.aws *.airflow.eu-south-1.on.aws *.airflow.eu-south-2.on.aws *.airflow.eu-west-1.on.aws *.airflow.eu-west-2.on.aws *.airflow.eu-west-3.on.aws *.airflow.il-central-1.on.aws *.airflow.me-central-1.on.aws *.airflow.me-south-1.on.aws *.airflow.sa-east-1.on.aws *.airflow.us-east-1.on.aws *.airflow.us-east-2.on.aws *.airflow.us-west-1.on.aws *.airflow.us-west-2.on.aws *.airoapp.ai *.aivencloud.com *.alces.network *.ap-east-1.airflow.amazonaws.com *.ap-east-1.cs.amazonlightsail.com *.ap-east-1.rds.amazonaws.com *.ap-east-2.rds.amazonaws.com *.ap-north-1.r.cloud.int.apple *.ap-northeast-1.airflow.amazonaws.com *.ap-northeast-1.cs.amazonlightsail.com *.ap-northeast-1.rds.amazonaws.com *.ap-northeast-2.airflow.amazonaws.com *.ap-northeast-2.cs.amazonlightsail.com *.ap-northeast-2.rds.amazonaws.com *.ap-northeast-3.airflow.amazonaws.com *.ap-northeast-3.rds.amazonaws.com *.ap-south-1.airflow.amazonaws.com *.ap-south-1.cs.amazonlightsail.com *.ap-south-1.r.cloud.int.apple *.ap-south-1.rds.amazonaws.com *.ap-south-2.airflow.amazonaws.com *.ap-south-2.r.cloud.int.apple *.ap-south-2.rds.amazonaws.com *.ap-southeast-1.airflow.amazonaws.com *.ap-southeast-1.cs.amazonlightsail.com *.ap-southeast-1.rds.amazonaws.com *.ap-southeast-2.airflow.amazonaws.com *.ap-southeast-2.cs.amazonlightsail.com *.ap-southeast-2.rds.amazonaws.com *.ap-southeast-3.airflow.amazonaws.com *.ap-southeast-3.cs.amazonlightsail.com *.ap-southeast-3.rds.amazonaws.com *.ap-southeast-4.airflow.amazonaws.com *.ap-southeast-4.rds.amazonaws.com *.ap-southeast-5.airflow.amazonaws.com *.ap-southeast-5.cs.amazonlightsail.com *.ap-southeast-5.rds.amazonaws.com *.ap-southeast-6.rds.amazonaws.com *.ap-southeast-7.airflow.amazonaws.com *.ap-southeast-7.rds.amazonaws.com *.apps.grok.bot *.appwrite.run *.at.playit.plus *.at.ply.gg *.atlassian-3p-us-gov-mod.com *.atlassian-3p.com *.atlassian-isolated-3p.com *.auiusercontent.com *.awdev.ca *.awsapprunner.com *.azure.databricksapps.com *.azurecontainer.io *.beget.app *.begetcdn.cloud *.build.run *.builder.code.com *.builtwithrocket.new *.bwcloud-os-instance.de *.c.ts.net *.ca-central-1.airflow.amazonaws.com *.ca-central-1.cs.amazonlightsail.com *.ca-central-1.rds.amazonaws.com *.ca-west-1.airflow.amazonaws.com *.ca-west-1.rds.amazonaws.com *.ci.crm.dev *.ck *.cloud.int.apple *.cloud.metacentrum.cz *.cloudera.site *.clusters.rdpa.co *.cn-north-1.airflow.amazonaws.com.cn *.cn-northwest-1.airflow.amazonaws.com.cn *.cn.st *.code.run *.compute-1.amazonaws.com *.compute.amazonaws.com *.compute.amazonaws.com.cn *.compute.estate *.compute.herokuapp.com *.cursorusercontent.com *.customer-oci.com *.d.crm.dev *.database.run *.dev-builder.code.com *.dev.adobeaemcloud.com *.developer.app *.devinapps.com *.digitaloceanspaces.com *.dweb.link *.elb.amazonaws.com *.elb.amazonaws.com.cn *.er *.eth.limo *.eth.link *.eu-central-1.airflow.amazonaws.com *.eu-central-1.cs.amazonlightsail.com *.eu-central-1.r.cloud.int.apple *.eu-central-1.rds.amazonaws.com *.eu-central-2.airflow.amazonaws.com *.eu-central-2.rds.amazonaws.com *.eu-north-1.airflow.amazonaws.com *.eu-north-1.cs.amazonlightsail.com *.eu-north-1.r.cloud.int.apple *.eu-south-1.airflow.amazonaws.com *.eu-south-2.airflow.amazonaws.com *.eu-south-2.cs.amazonlightsail.com *.eu-west-1.airflow.amazonaws.com *.eu-west-1.cs.amazonlightsail.com *.eu-west-1.rds.amazonaws.com *.eu-west-2.airflow.amazonaws.com *.eu-west-2.cs.amazonlightsail.com *.eu-west-2.rds.amazonaws.com *.eu-west-3.airflow.amazonaws.com *.eu-west-3.cs.amazonlightsail.com *.eu-west-3.rds.amazonaws.com *.ewp.live *.ex.futurecms.at *.ex.ortsinfo.at *.experiments.sagemaker.aws *.firenet.ch *.fk *.frusky.de *.futurecms.at *.gateway.dev *.hercules.cloud *.host.cloud *.hosted.app *.hosting.myjino.ru *.hosting.ovh.net *.icp.net *.id.pub *.il-central-1.airflow.amazonaws.com *.il-central-1.rds.amazonaws.com *.in.futurecms.at *.inbrowser.dev *.inbrowser.link *.jm *.kawasaki.jp *.kin.one *.kin.pub *.kitakyushu.jp *.kobe.jp *.kunden.ortsinfo.at *.landing.myjino.ru *.lcl.dev *.lclstage.dev *.linodeobjects.com *.litng.ai *.localto.net *.loop32.app *.lutrausercontent.com *.magentosite.cloud *.me-central-1.airflow.amazonaws.com *.me-central-1.rds.amazonaws.com *.me-south-1.airflow.amazonaws.com *.me-south-1.rds.amazonaws.com *.metaaiusercontent.com *.migration.run *.mm *.moonscale.io *.mtls.run.app *.mx-central-1.rds.amazonaws.com *.nagoya.jp *.nodebalancer.linode.com *.nom.br *.northflank.app *.np *.nxa.eu *.oaiusercontent.com *.oci.customer-oci.com *.ocp.customer-oci.com *.ocs.customer-oci.com *.on-k3s.io *.on-rancher.cloud *.on-rio.io *.oraclecloudapps.com *.oraclegovcloudapps.com *.oraclegovcloudapps.uk *.otap.co *.owo.codes *.p.azurewebsites.net *.pa.crm.dev *.pages.grok.bot *.paywhirl.com *.pb.crm.dev *.pc.crm.dev *.pd.crm.dev *.pe.crm.dev *.pf.crm.dev *.pg *.platformsh.site *.prairielearn-user-content.com *.private.repost.aws *.privatelink.snowflake.app *.qualyhqpartner.com *.qualyhqportal.com *.quipelements.com *.r.appspot.com *.r.cloud.int.apple *.raw.icp0.io *.raw.icp1.io *.rds.cn-north-1.amazonaws.com.cn *.rds.cn-northwest-1.amazonaws.com.cn *.replit.dev *.run.app *.s.brave.app *.s.brave.dev *.s.brave.io *.sa-east-1.airflow.amazonaws.com *.sa-east-1.cs.amazonlightsail.com *.sa-east-1.rds.amazonaws.com *.sapporo.jp *.sbox.sh *.sch.uk *.sendai.jp *.services.clever-cloud.com *.shared.atlassian-3p-us-gov-mod.com *.shared.atlassian-3p.com *.shared.atlassian-isolated-3p.com *.snowflake.app *.spectrum.myjino.ru *.srvrless.rdpa.co *.statics.cloud *.stg-builder.code.com *.stg.dev *.stgstage.dev *.stolos.io *.strw.app *.svc.firenet.ch *.sys.qcx.io *.teams.replit.dev *.telebit.xyz *.transurl.be *.transurl.eu *.transurl.nl *.triton.zone *.tst.site *.upsun.app *.us-central-1.r.cloud.int.apple *.us-central-2.r.cloud.int.apple *.us-east-1.airflow.amazonaws.com *.us-east-1.cs.amazonlightsail.com *.us-east-1.r.cloud.int.apple *.us-east-1.rds.amazonaws.com *.us-east-2.airflow.amazonaws.com *.us-east-2.cs.amazonlightsail.com *.us-east-2.r.cloud.int.apple *.us-east-2.rds.amazonaws.com *.us-gov-east-1.rds.amazonaws.com *.us-gov-west-1.rds.amazonaws.com *.us-northeast-1.rds.amazonaws.com *.us-west-1.airflow.amazonaws.com *.us-west-1.r.cloud.int.apple *.us-west-1.rds.amazonaws.com *.us-west-2.airflow.amazonaws.com *.us-west-2.cs.amazonlightsail.com *.us-west-2.r.cloud.int.apple *.us-west-2.rds.amazonaws.com *.us-west-3.r.cloud.int.apple *.user.fm *.user.localcert.dev *.usercontent.goog *.vps.myjino.ru *.vultrobjects.com *.w.crm.dev *.wa.crm.dev *.wadl.top *.wb.crm.dev *.wc.crm.dev *.wd.crm.dev *.we.crm.dev *.webhare.dev *.webpaas.ovh.net *.wf.crm.dev *.xenonconnect.de *.xver.run *.yokohama.jp *.zerops.app *.zerops.zone *.ztna-dingtalk.com 0.bg 000webhostapp.com 0am.jp 0g0.jp 0j0.jp 0t0.jp 1.azurestaticapps.net 1.bg 123hjemmeside.dk 123hjemmeside.no 123homepage.it 123kotisivu.fi 123minsida.se 123miweb.es 123paginaweb.pt 123siteweb.fr 123webseite.at 123webseite.de 123website.be 123website.ch 123website.lu 123website.nl 12hp.at 12hp.ch 12hp.de 1337.pictures 16-b.it 180r.com 1cooldns.com 1sol.pk 2-d.jp 2.azurestaticapps.net 2.bg 2000.hu 2038.io 2ix.at 2ix.ch 2ix.de 3.azurestaticapps.net 3.bg 32-b.it 3utilities.com 4.at 4.azurestaticapps.net 4.bg 4lima.at 4lima.ch 4lima.de 4u.com 5.azurestaticapps.net 5.bg 5g.in 6.azurestaticapps.net 6.bg 611.to 64-b.it 6g.in 7.azurestaticapps.net 7.bg 8.bg 9.bg 9guacu.br a.bg a.prod.fastly.net a.se a.ssl.fastly.net a2hosted.com aa.no aaa.pro aarborte.no ab.ca abashiri.hokkaido.jp abasthan.app abc.br abeno.osaka.jp aberdeen.wa.us abg.ec abiko.chiba.jp abira.hokkaido.jp abkhazia.su abo.pa abr.it abrdns.com abruzzo.it abu.yamaguchi.jp abyme.dev ac.ae ac.at ac.bd ac.be ac.bw ac.ci ac.cn ac.cr ac.cy ac.eg ac.fj ac.gn ac.gov.br ac.id ac.il ac.im ac.in ac.ir ac.jp ac.ke ac.kr ac.leg.br ac.lk ac.ls ac.ma ac.me ac.ml ac.mu ac.mw ac.mz ac.ni ac.nz ac.pa ac.pk ac.pr ac.rs ac.ru ac.rw ac.se ac.sz ac.th ac.tz ac.ug ac.uk ac.vn ac.za ac.zm ac.zw aca.pro academia.bo accesscam.org accident-investigation.aero accident-prevention.aero acct.pro achi.nagano.jp act.au act.edu.au activetrail.biz ad.jp ad.vn adachi.tokyo.jp adm.br adm.ec adobeaemcloud.com adobeaemcloud.net adobeio-static.net adobeioruntime.net adult.ht adv.br adv.mz adygeya.ru adygeya.su ae.kg ae.org aejrie.no aem.live aem.network aem.page aem.reviews aero.in aero.mv aerobatic.aero aeroclub.aero aerodrome.aero aeroport.fr af-south-1.elasticbeanstalk.com affinitylottery.org.uk afjord.no africa.bj africa.com ag.it aga.niigata.jp agano.niigata.jp agdenes.no agematsu.nagano.jp agent37.app agental.site agents.aero agilevibes.app agr.br agrar.hu agri.jo agric.bw agric.za agrigento.it agro.bj agro.bo agro.pl agron.ec aguni.okinawa.jp ah.cn ah.no ai.bd ai.id ai.in ai.jo ai.kr ai.studio ai.vn aibetsu.hokkaido.jp aichi.jp aid.pl aikawa.kanagawa.jp ainan.ehime.jp aioi.hyogo.jp aip.ee air-surveillance.aero air-traffic-control.aero aircraft.aero airline.aero airport.aero airtraffic.aero aisai.aichi.jp aisho.shiga.jp aiven.app aiwebinfra.app aizubange.fukushima.jp aizumi.tokushima.jp aizumisato.fukushima.jp aizuwakamatsu.fukushima.jp aju.br ak.us akabira.hokkaido.jp akadns.net akagi.shimane.jp akaiwa.okayama.jp akamai-staging.net akamai.net akamaiedge-staging.net akamaiedge.net akamaihd-staging.net akamaihd.net akamaiorigin-staging.net akamaiorigin.net akamaized-staging.net akamaized.net akashi.hyogo.jp aki.kochi.jp akiruno.tokyo.jp akishima.tokyo.jp akita.akita.jp akita.jp akkeshi.hokkaido.jp aknoluokta.no ako.hyogo.jp akrehamn.no aktyubinsk.su akune.kagoshima.jp al.eu.org al.gov.br al.it al.leg.br al.no al.us alaheadju.no aland.fi alessandria.it alesund.no algard.no alibabacloudcs.com alp1.ae.flow.ch alstahaug.no alt.na alt.za alta.no altervista.org alto-adige.it altoadige.it alumni.in alvdal.no alwaysdata.net am.br am.gov.br am.in am.leg.br ama.aichi.jp ama.shimane.jp amagasaki.hyogo.jp amakusa.kumamoto.jp amami.kagoshima.jp amazonaws.com amazonlightsail.com ambulance.aero ami.ibaraki.jp amli.no amot.no amp.pr amplifyapp.com ams.scw.site an.it analytics-gateway.ap-northeast-1.amazonaws.com analytics-gateway.ap-northeast-2.amazonaws.com analytics-gateway.ap-south-1.amazonaws.com analytics-gateway.ap-southeast-1.amazonaws.com analytics-gateway.ap-southeast-2.amazonaws.com analytics-gateway.eu-central-1.amazonaws.com analytics-gateway.eu-west-1.amazonaws.com analytics-gateway.us-east-1.amazonaws.com analytics-gateway.us-east-2.amazonaws.com analytics-gateway.us-west-2.amazonaws.com anamizu.ishikawa.jp anan.nagano.jp anan.tokushima.jp anani.br ancona.it andasuolo.no andebu.no ando.nara.jp andoy.no andria-barletta-trani.it andria-trani-barletta.it andriabarlettatrani.it andriatranibarletta.it angiang.vn angry.jp anjo.aichi.jp ann-arbor.mi.us annaka.gunma.jp anpachi.gifu.jp antagonist.cloud ao.it aogaki.hyogo.jp aogashima.tokyo.jp aoki.nagano.jp aomori.aomori.jp aomori.jp aosta-valley.it aosta.it aostavalley.it aoste.it ap-east-1.elasticbeanstalk.com ap-northeast-1.elasticbeanstalk.com ap-northeast-2.elasticbeanstalk.com ap-northeast-3.elasticbeanstalk.com ap-south-1.elasticbeanstalk.com ap-south-2.elasticbeanstalk.com ap-southeast-1.elasticbeanstalk.com ap-southeast-2.convex.cloud ap-southeast-2.convex.site ap-southeast-2.elasticbeanstalk.com ap-southeast-3.elasticbeanstalk.com ap-southeast-4.elasticbeanstalk.com ap-southeast-5.elasticbeanstalk.com ap-southeast-6.elasticbeanstalk.com ap-southeast-7.elasticbeanstalk.com ap.gov.br ap.gov.pl ap.it ap.leg.br ap.ngrok.io ap.vn apac.smithbox.dev aparecida.br api.br api.gov.uk api.lp.dev api.myxclade.com apigee.io app-ionos.space app.amba.host app.br app.layerbase.tech app.os.fedoraproject.org app.os.stg.fedoraproject.org app.render.com appengine.flow.ch applippli.site appmedo.com apps-1and1.com apps-1and1.net apps.aos.qa.quanticxusercontent.com apps.aos.quanticxusercontent.com apps.arraylake.app apps.devs.ai apps.fbsbx.com apps.lair.io apps.mistral.run apps.redo.cloud appspacehosted.com appspaceusercontent.com appspot.com appudo.net appwrite.global appwrite.network aq.it ar.it ar.us arai.shizuoka.jp arakawa.saitama.jp arakawa.tokyo.jp arao.kumamoto.jp architectes.bj ardal.no aremark.no arendal.no arezzo.it ariake.saga.jp arida.wakayama.jp aridagawa.wakayama.jp arita.saga.jp arkhangelsk.su armenia.su arna.no arq.br arqt.ec art.br art.do art.dz art.ec art.ht art.ml art.pl art.sn arte.bo artifen.site arts.nf arts.ro arts.ve arvanedge.ir arvo.network as.sh.cn as.us asago.hyogo.jp asahi.chiba.jp asahi.ibaraki.jp asahi.mie.jp asahi.nagano.jp asahi.toyama.jp asahi.yamagata.jp asahikawa.hokkaido.jp asaka.saitama.jp asakawa.fukushima.jp asakuchi.okayama.jp asaminami.hiroshima.jp ascoli-piceno.it ascolipiceno.it aseral.no ashgabad.su ashibetsu.hokkaido.jp ashikaga.tochigi.jp ashiya.fukuoka.jp ashiya.hyogo.jp ashoro.hokkaido.jp asker.no askim.no askoy.no askvoll.no asn.au asn.lv asnes.no aso.kumamoto.jp ass.km assabu.hokkaido.jp assessments.cx assn.lk asso.ci asso.dz asso.eu.org asso.fr asso.gp asso.ht asso.km asso.mc asso.ml asso.nc asso.re association.aero assur.bj asti.it asuke.aichi.jp at-band-camp.net at.emf.camp at.eu.org at.it atami.shizuoka.jp ath.cx atl.jelastic.vps-host.net atm.pl atmeta.com ato.br atoms.world atsugi.kanagawa.jp atsuma.hokkaido.jp au.eu.org au.ngrok.io audnedal.no augustow.pl aukra.no aure.no aurland.no aurskog-holand.no aus.basketball austevoll.no australiacentral-01.azurewebsites.net australiacentral2-01.azurewebsites.net australiaeast-01.azurewebsites.net australiasoutheast-01.azurewebsites.net austrheim.no austriaeast-01.azurewebsites.net auth-fips.us-east-1.amazoncognito.com auth-fips.us-east-2.amazoncognito.com auth-fips.us-gov-east-1.amazoncognito.com auth-fips.us-gov-west-1.amazoncognito.com auth-fips.us-west-1.amazoncognito.com auth-fips.us-west-2.amazoncognito.com auth.af-south-1.amazoncognito.com auth.ap-east-1.amazoncognito.com auth.ap-east-2.amazoncognito.com auth.ap-northeast-1.amazoncognito.com auth.ap-northeast-2.amazoncognito.com auth.ap-northeast-3.amazoncognito.com auth.ap-south-1.amazoncognito.com auth.ap-south-2.amazoncognito.com auth.ap-southeast-1.amazoncognito.com auth.ap-southeast-2.amazoncognito.com auth.ap-southeast-3.amazoncognito.com auth.ap-southeast-4.amazoncognito.com auth.ap-southeast-5.amazoncognito.com auth.ap-southeast-6.amazoncognito.com auth.ap-southeast-7.amazoncognito.com auth.ca-central-1.amazoncognito.com auth.ca-west-1.amazoncognito.com auth.cognito-idp.eusc-de-east-1.on.amazonwebservices.eu auth.eu-central-1.amazoncognito.com auth.eu-central-2.amazoncognito.com auth.eu-north-1.amazoncognito.com auth.eu-south-1.amazoncognito.com auth.eu-south-2.amazoncognito.com auth.eu-west-1.amazoncognito.com auth.eu-west-2.amazoncognito.com auth.eu-west-3.amazoncognito.com auth.il-central-1.amazoncognito.com auth.lovable.app auth.me-central-1.amazoncognito.com auth.me-south-1.amazoncognito.com auth.mx-central-1.amazoncognito.com auth.sa-east-1.amazoncognito.com auth.us-east-1.amazoncognito.com auth.us-east-2.amazoncognito.com auth.us-west-1.amazoncognito.com auth.us-west-2.amazoncognito.com authgear-staging.com authgearapps.com author.aero auto.pl av.it av.tr avellino.it averoy.no avocat.fr avocat.pro avocats.bj avoues.fr awaji.hyogo.jp aws-gov.databricksapps.us aws.databricksapps.com aws.smithbox.dev awsapps.com awsglobalaccelerator.com aya.miyazaki.jp ayabe.kyoto.jp ayagawa.kagawa.jp ayase.kanagawa.jp az.us azerbaijan.su azimuth.network azumino.nagano.jp azure-api.net azure-api.us azure-mobile.net azure.smithbox.dev azureedge.net azurefd.net azurestaticapps.net azurewebsites.net azurewebsites.us b-data.io b.bg b.br b.se b.ssl.fastly.net ba.gov.br ba.it ba.leg.br babia-gora.pl babyblue.jp babymilk.jp bacgiang.vn backan.vn backdrop.jp baclieu.vn bacninh.vn badaddja.no bahcavuotna.no bahccavuotna.no baidar.no bainbridge-isl.wa.us bajddar.no balashov.su balat.no balena-devices.com balestrand.no ballangen.no ballooning.aero balsan-sudtirol.it balsan-suedtirol.it balsan.it balsfjord.no bambina.jp bamble.no bandai.fukushima.jp bando.ibaraki.jp bank.in bar.ec bar.pro bardu.no bari.it baria-vungtau.vn barletta-trani-andria.it barlettatraniandria.it barrel-of-knowledge.info barrell-of-knowledge.info barsy.bg barsy.ca barsy.club barsy.co.uk barsy.de barsy.dev barsy.eu barsy.gr barsy.in barsy.info barsy.io barsy.me barsy.menu barsy.mobi barsy.net barsy.online barsy.org barsy.pro barsy.pub barsy.ro barsy.rs barsy.shop barsy.site barsy.store barsy.support barsy.uk barsycenter.com barsyonline.co.uk barsyonline.com barsyonline.menu barsyonline.shop barueri.br barum.no bas.it base.ec base.shop base44-sandbox.com base44.app bashkiria.ru bashkiria.su basicserver.io basilicata.it bato.tochigi.jp batsfjord.no bbroot.com bbs.tr bc.ca bd.se be.eu.org beagleboard.io bearalvahki.no bearblog.dev beardu.no bearly.sh bedzin.pl beep.pl beiarn.no bel.tr belem.br belgiumcentral-01.azurewebsites.net bellevue.wa.us belluno.it benevento.it bentre.vn beppu.oita.jp berg.no bergamo.it bergen.no berlevag.no beskidy.pl bet.ar bet.br beta.wmcloud.org better-than.tv bg.eu.org bg.it bg5.net bhz.br bi.it bialowieza.pl bialystok.pl bib.br bib.ve bibai.hokkaido.jp biei.hokkaido.jp bielawa.pl biella.it bielsko.pl bieszczady.pl bievat.no bifuka.hokkaido.jp bigscoots-staging.com bihar.in bihoro.hokkaido.jp bindal.no binhdinh.vn binhduong.vn binhphuoc.vn binhthuan.vn bio.br bir.ru biratori.hokkaido.jp birkenes.no bitbucket.io bitter.jp biz.az biz.bb biz.cy biz.dk biz.et biz.fj biz.gh biz.id biz.in biz.ki biz.ls biz.mv biz.mw biz.my biz.ng biz.ni biz.nr biz.pk biz.pl biz.pr biz.ss biz.tj biz.tr biz.tt biz.ua biz.vn biz.wf biz.zm bizen.okayama.jp bj.cn bjerkreim.no bjugn.no bkk1.xverstorage.com bl.it blackbaudcdn.net blacktops.app blacktops.page blob.core.usgovcloudapi.net blob.core.windows.net blog.bo blog.br blogdns.com blogdns.net blogdns.org blogsite.org blogspot.co.uk blogspot.com blogspot.com.br blogspot.de blogspot.fr blogspot.in blogsyte.com bluebite.io blush.jp bmd.br bmoattachments.org bn.it bnr.la bo.it bo.nordland.no bo.telemark.no boavista.br bodo.no bokn.no boldlygoingnowhere.org boleslawiec.pl bolivia.bo bologna.it bolt.host bolt.hu bolzano-altoadige.it bolzano.it bomlo.no bona.jp bonto.page boo.jp book.online boomla.net bot.cd botda.sh botdash.app botdash.dev botdash.gg botdash.net botdash.xyz bounceme.net boutir.com box.ca boxfuse.io boy.jp boyfriend.jp bozen-sudtirol.it bozen-suedtirol.it bozen.it bplaced.com bplaced.de bplaced.net br.com br.it brainerce.app brand.se brasilia.me brave.app brave.dev brave.io brazilsouth-01.azurewebsites.net brazilsoutheast-01.azurewebsites.net bremanger.no bremerton.wa.us brescia.it brindisi.it broke-it.net broker.aero bronnoy.no bronnoysund.no browsersafetymark.io brumunddal.no bryansk.su bryne.no bs.it bsb.br bss.design bt.it bu.no bubbleapps.io budejju.no builtwithdark.com bukhara.su bulsan-sudtirol.it bulsan-suedtirol.it bulsan.it bumbleshrimp.com bungoono.oita.jp bungotakada.oita.jp bunkyo.tokyo.jp busan.kr business.in but.jp buyshop.jp buyshouses.net buzen.fukuoka.jp bydgoszcz.pl byen.site bygland.no bykle.no bytom.pl bz.it c-om.kr c-om.us c.bg c.cdn77.org c.se c01.kr c66.me ca-central-1.convex.cloud ca-central-1.convex.site ca-central-1.elasticbeanstalk.com ca-west-1.elasticbeanstalk.com ca.eu.org ca.in ca.it ca.reclaim.cloud ca.us caa.aero cable-modem.org caffeine.site caffeine.xyz cafjs.com cagliari.it cahcesuolo.no cal.it calabria.it calculators.cx caltanissetta.it cam.it camau.vn camdvr.org campaign.gov.uk campania.it campidano-medio.it campidanomedio.it campinagrande.br campinas.br campobasso.it can.re canadacentral-01.azurewebsites.net canadaeast-01.azurewebsites.net candypop.jp cans.page cantho.vn canva-apps.cn canva-apps.com canva-code.cn canva-hosted-embed.com canva.link canva.run canvacode.com caobang.vn capoo.jp caracal.mythic-beasts.com carbonia-iglesias.it carboniaiglesias.it cargo.aero carrara-massa.it carraramassa.it carrd.co casacam.net caserta.it casino.hu catania.it catanzaro.it catering.aero catfood.jp catholic.edu.au caxias.br cb.it cbg.ru cc.ak.us cc.al.us cc.ar.us cc.as.us cc.az.us cc.ca.us cc.cd cc.co.us cc.ct.us cc.dc.us cc.de.us cc.fl.us cc.ga.us cc.gu.us cc.hi.us cc.ia.us cc.id.us cc.il.us cc.in.us cc.ks.us cc.ky.us cc.la.us cc.ma.us cc.md.us cc.me.us cc.mi.us cc.mn.us cc.mo.us cc.ms.us cc.mt.us cc.nc.us cc.ne.us cc.nh.us cc.nj.us cc.nm.us cc.nv.us cc.ny.us cc.oh.us cc.ok.us cc.or.us cc.pa.us cc.pr.us cc.ri.us cc.sc.us cc.sd.us cc.tn.us cc.tx.us cc.ua cc.ut.us cc.va.us cc.vi.us cc.vt.us cc.wa.us cc.wi.us cc.wv.us cc.wy.us cci.fr ccwu.cc cd.eu.org cdn-edges.net cdn.amba.host cdn.bubble.io cdn.cloudflare.net cdn.cloudflareanycast.net cdn.cloudflarecn.net cdn.cloudflareglobal.net cdn.prod.atlassian-dev.net cdn77-ssl.net cdn77-storage.com ce.gov.br ce.it ce.leg.br cechire.com ceero.site centralia.wa.us centralindia-01.azurewebsites.net centralus-01.azurewebsites.net centralus.azurestaticapps.net centraluseuap-01.azurewebsites.net certification.aero cesena-forli.it cesenaforli.it cf-ipfs.com cfolks.pl ch.eu.org ch.it ch.trendhosting.cloud chambagri.fr championship.aero channelsdvr.net charter.aero chatgpt.site cheap.jp chef.ec chehalis.wa.us cherkassy.ua cherkasy.ua chernigov.ua chernihiv.ua chernivtsi.ua chernovtsy.ua chiba.jp chicappa.jp chichibu.saitama.jp chieti.it chigasaki.kanagawa.jp chihayaakasaka.osaka.jp chijiwa.nagasaki.jp chikugo.fukuoka.jp chikuho.fukuoka.jp chikuhoku.nagano.jp chikujo.fukuoka.jp chikuma.nagano.jp chikusei.ibaraki.jp chikushino.fukuoka.jp chikuzen.fukuoka.jp chilecentral-01.azurewebsites.net chillout.jp chimkent.su chino.nagano.jp chippubetsu.hokkaido.jp chips.jp chirurgiens-dentistes-en-france.fr chirurgiens-dentistes.fr chiryu.aichi.jp chita.aichi.jp chitose.hokkaido.jp chiyoda.gunma.jp chiyoda.tokyo.jp chizu.tottori.jp chofu.tokyo.jp chonan.chiba.jp chosei.chiba.jp choshi.chiba.jp chowder.jp choyo.kumamoto.jp chtr.k12.ma.us chu.jp chungbuk.kr chungnam.kr chuo.chiba.jp chuo.fukuoka.jp chuo.osaka.jp chuo.tokyo.jp chuo.yamanashi.jp ci.it ciao.jp ciencia.bo cieszyn.pl cim.br ciscofreak.com cistron.nl city.hu civilaviation.aero ck.ua cl.it clan.rip claude.app claudeusercontent.com clerk.app clerkstage.app cleverapps.cc cleverapps.io cleverapps.tech clickrising.net client.scrypted.io cloud-ip.biz cloud-ip.cc cloud.fedoraproject.org cloud.goog cloud.interhostsolutions.be cloud.mistral.run cloud.modelence.app cloud.nospamproxy.com cloud.run cloud66.ws cloudaccess.host cloudaccess.net cloudapp.net cloudbeesusercontent.io cloudflare-ipfs.com cloudflare.app cloudflare.net cloudfront.net cloudfunctions.net cloudjiffy.net cloudns.asia cloudns.be cloudns.biz cloudns.cc cloudns.ch cloudns.cl cloudns.club cloudns.cx cloudns.eu cloudns.in cloudns.info cloudns.nz cloudns.org cloudns.ph cloudns.pro cloudns.pw cloudns.us cloudsite.builders cloudycluster.net cloudzyro.app club.aero club.tw clusterz.app cn-north-1.eb.amazonaws.com.cn cn-northwest-1.eb.amazonaws.com.cn cn.com cn.eu.org cn.in cn.it cn.ua cng.br cnpy.gdn cnt.br co.ae co.ag co.am co.ao co.at co.az co.bb co.bd co.bi co.biz.ng co.bj co.bn co.business co.bw co.bz co.ca co.ci co.cl co.cm co.com co.cr co.cv co.cz co.de co.dk co.dm co.education co.events co.financial co.fo co.gg co.gl co.gy co.hu co.id co.il co.im co.in co.io co.ir co.it co.je co.jp co.ke co.kr co.krd co.lc co.ls co.ma co.me co.mg co.mu co.mw co.mz co.na co.network co.ni co.nl co.no co.nz co.om co.pl co.place co.pn co.ro co.rs co.rw co.scot co.site co.ss co.st co.sz co.technology co.th co.tj co.tm co.tt co.tz co.ua co.ug co.uk co.us co.uz co.ve co.vi co.za co.zm co.zw cockpit.fr-par.scw.cloud cockpit.nl-ams.scw.cloud cockpit.pl-waw.scw.cloud cocotte.jp codara.cloud codeberg.page codepen.app codepen.dev codespot.com codigate.app cog.mi.us col.ng collegefan.org com.ac com.af com.ag com.ai com.al com.am com.ar com.au com.aw com.az com.ba com.bb com.bd com.bh com.bi com.bj com.bm com.bn com.bo com.br com.bs com.bt com.by com.bz com.ci com.cm com.cn com.co com.cu com.cv com.cw com.cy com.de com.dm com.do com.dz com.ec com.ee com.eg com.es com.et com.fj com.fm com.fo com.fr com.ge com.gh com.gi com.gl com.gn com.gp com.gr com.gt com.gu com.gy com.hk com.hn com.hr com.ht com.im com.in com.io com.iq com.jo com.kg com.kh com.ki com.km com.kp com.kw com.ky com.kz com.la com.lb com.lc com.lk com.lr com.lv com.ly com.mg com.mk com.ml com.mo com.ms com.mt com.mu com.mv com.mw com.mx com.my com.na com.nf com.ng com.ni com.nr com.om com.pa com.pe com.pf com.ph com.pk com.pl com.pr com.ps com.pt com.py com.qa com.re com.ro com.ru com.sa com.sb com.sc com.sd com.se com.sg com.sh com.sl com.sn com.so com.ss com.st com.sv com.sy com.tj com.tm com.tn com.to com.tr com.tt com.tw com.ua com.ug com.uy com.uz com.vc com.ve com.vi com.vn com.vu com.ws com.ye com.zm commune.am community-pro.de community-pro.net como.it conf.au conf.lv conference.aero conn.uk consent-portal.bedrock-agentcore.ap-northeast-1.amazonaws.com consent-portal.bedrock-agentcore.ap-northeast-2.amazonaws.com consent-portal.bedrock-agentcore.ap-south-1.amazonaws.com consent-portal.bedrock-agentcore.ap-south-2.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-1.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-2.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-5.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-7.amazonaws.com consent-portal.bedrock-agentcore.ca-central-1.amazonaws.com consent-portal.bedrock-agentcore.eu-central-1.amazonaws.com consent-portal.bedrock-agentcore.eu-north-1.amazonaws.com consent-portal.bedrock-agentcore.eu-south-1.amazonaws.com consent-portal.bedrock-agentcore.eu-south-2.amazonaws.com consent-portal.bedrock-agentcore.eu-west-1.amazonaws.com consent-portal.bedrock-agentcore.eu-west-2.amazonaws.com consent-portal.bedrock-agentcore.eu-west-3.amazonaws.com consent-portal.bedrock-agentcore.sa-east-1.amazonaws.com consent-portal.bedrock-agentcore.us-east-1.amazonaws.com consent-portal.bedrock-agentcore.us-east-2.amazonaws.com consent-portal.bedrock-agentcore.us-gov-west-1.amazonaws.com consent-portal.bedrock-agentcore.us-west-1.amazonaws.com consent-portal.bedrock-agentcore.us-west-2.amazonaws.com consulado.st consultant.aero consulting.aero cont.ec contagem.br control.aero convex.app convex.cloud convex.site coolblog.jp coop.ar coop.br coop.ht coop.in coop.km coop.mv coop.mw coop.py coop.rw cooperativa.bo copro.uk corespeed.app cosenza.it couchpotatofries.org council.aero coz.br cpa.ec cpa.pro cpanel.site cprapid.com cpserver.com cq.cn cr.it cr.ua craft.me cranky.jp crap.jp crbts.app crd.co cremona.it crew.aero cri.br cri.nz crimea.ua crotone.it cs.in cs.it cs.keliweb.cloud csb.app csx.cc ct.it ct.us ctfcloud.net ctfd.io cue.ec cuiaba.br cuneo.it curitiba.br cust.cloudscale.ch cust.dev.thingdust.io cust.disrec.thingdust.io cust.prod.thingdust.io cust.retrosnub.co.uk cust.testing.thingdust.io custom.metacentrum.cz customer.mythic-beasts.com customer.speedpartner.de cutegirl.jp cutveysites.com cv.ua cx.ua cy.eu.org cyb.ge cyon.link cyon.site cz.eu.org cz.it czeladz.pl czest.pl d.bg d.gv.vc d.se d6.ply.gg daa.jp daegu.kr daejeon.kr daemon.asia daemon.panel.gg dagestan.ru dagestan.su daigo.ibaraki.jp daisen.akita.jp daito.osaka.jp daiwa.hiroshima.jp daklak.vn daknong.vn damnserver.com danang.vn darklang.io date.fukushima.jp date.hokkaido.jp dattolocal.com dattolocal.net dattorelay.com dattoweb.com davvenjarga.no davvesiida.no daynight.jp dazaifu.fukuoka.jp dc.us ddl.fr-par.scw.cloud ddl.nl-ams.scw.cloud ddl.pl-waw.scw.cloud ddns-ip.net ddns.berlin ddns.ge ddns.me ddns.net ddns.wtf ddnsfree.com ddnsgeek.com ddnsguru.com ddnsking.com ddnss.de ddnss.org ddnssec.de de.com de.cool de.eu.org de.object.ncloudstorage.com de.trendhosting.cloud de.us de5.net deatnu.no debian.net deca.jp deci.jp dedibox.fr dedyn.io deed.page deepdynamic.space def.br definima.io definima.net delhi.in dell-ogliastra.it dellogliastra.it demo.datadetect.com demo.jelastic.com democracia.bo demon.nl denmarkeast-01.azurewebsites.net deno-staging.dev deno.dev deno.net dent.ec dep.no deployagent.com deployagent.space deporte.bo des.br desa.id design.aero det.br deus-canvas.com deuxfleurs.eu deuxfleurs.page dev.br dev.cv dev.project-study.com development.run devices.resinstaging.io df.gov.br df.leg.br dfirma.pl dgca.aero dgn.ec dielddanuorri.no dienbien.vn digick.jp digicompute.dev direct.quickconnect.cn direct.quickconnect.to directwp.eu disco.ec discordsays.com discordsez.com discourse.diy discourse.group discourse.team diskstation.me diskussionsbereich.de ditchyourip.com divtasvuodna.no divttasvuotna.no dix.asia dk.eu.org dkonto.pl dl.biz.ng dlugoleka.pl dn.ua dnepropetrovsk.ua dni.us dnipropetrovsk.ua dns-cloud.net dns-dynamic.net dns.army dns.navy dnsabr.com dnsalias.com dnsalias.net dnsalias.org dnsdojo.com dnsdojo.net dnsdojo.org dnsfor.me dnshome.at dnshome.cloud dnshome.de dnshome.eu dnshome.it dnsiskinky.com dnsking.ch dnsup.net dnsupdate.info dnsupdater.de doc.ec docsflowy.site does-it.net doesntexist.com doesntexist.org dojin.com donetsk.ua dongnai.vn dongthap.vn donna.no dontexist.com dontexist.net dontexist.org doomdns.com doomdns.org dopaas.com doshi.yamanashi.jp dovre.no dp.ua dpdns.org dr.in dr.tr draftbit.dev draftbit.page drammen.no drangedal.no drayddns.com dreamhosters.com drive-platform.com drive-platform.io drobak.no drr.ac dscloud.biz dscloud.me dscloud.mobi dsmynas.com dsmynas.net dsmynas.org dst.mi.us dtwh.fr-par.scw.cloud dtwh.nl-ams.scw.cloud dtwh.pl-waw.scw.cloud duckdns.org durumis.com dvrcam.info dvrdns.org dy.fi dyn-berlin.de dyn-ip24.de dyn-o-saur.com dyn.addr.tools dyn.cosidns.de dyn.ddnss.de dyn.home-webserver.de dyn.ninja dyn.now dynalias.com dynalias.net dynalias.org dynamic-dns.info dynamisches-dns.de dynathome.net dyndns-at-home.com dyndns-at-work.com dyndns-blog.com dyndns-free.com dyndns-home.com dyndns-ip.com dyndns-mail.com dyndns-office.com dyndns-pics.com dyndns-remote.com dyndns-server.com dyndns-web.com dyndns-wiki.com dyndns-work.com dyndns.biz dyndns.dappnode.io dyndns.ddnss.de dyndns.info dyndns.org dyndns.tv dyndns.ws dyndns1.de dyndnssec.de dynns.com dynserv.org dynu.net dynuddns.com dynuddns.net dynuhosting.com dynv6.net dyroy.no e.bg e.id e.se e12.ve e164.arpa e2b.app e4.cz east-kazakhstan.su eastasia-01.azurewebsites.net eastasia.azurestaticapps.net eastasiastage-01.azurewebsites.net eastus-01.azurewebsites.net eastus2-01.azurewebsites.net eastus2.azurestaticapps.net eastus2euap-01.azurewebsites.net eastus3-01.azurewebsites.net easypanel.app easypanel.host eating-organic.net eaton.mi.us ebetsu.hokkaido.jp ebina.kanagawa.jp ebino.miyazaki.jp ebiz.tw ec.cc echizen.fukui.jp ecn.br eco.bj eco.br ecologia.bo ecommerce-shop.pl econo.bj economia.bo ed.ao ed.ci ed.cr ed.jp edgecompute.app edgekey-staging.net edgekey.net edgestack.me edgesuite-staging.net edgesuite.net editor-canvas-dev.weweb.app editor-canvas.weweb.app editorx.io edogawa.tokyo.jp edu.ac edu.af edu.al edu.ao edu.ar edu.au edu.az edu.ba edu.bb edu.bd edu.bh edu.bi edu.bj edu.bm edu.bn edu.bo edu.br edu.bs edu.bt edu.bz edu.ci edu.cn edu.co edu.cu edu.cv edu.cw edu.dm edu.do edu.dz edu.ec edu.ee edu.eg edu.es edu.et edu.eu.org edu.fj edu.fm edu.gd edu.ge edu.gh edu.gi edu.gl edu.gn edu.gp edu.gr edu.gt edu.gu edu.gy edu.hk edu.hn edu.ht edu.in edu.io edu.iq edu.it edu.jo edu.kg edu.kh edu.ki edu.km edu.kn edu.kp edu.krd edu.kw edu.ky edu.kz edu.la edu.lb edu.lc edu.lk edu.lr edu.ls edu.lv edu.ly edu.me edu.mg edu.mk edu.ml edu.mn edu.mo edu.ms edu.mt edu.mv edu.mw edu.mx edu.my edu.mz edu.ng edu.ni edu.nr edu.om edu.pa edu.pe edu.pf edu.ph edu.pk edu.pl edu.pn edu.pr edu.ps edu.pt edu.py edu.qa edu.rs edu.ru edu.sa edu.sb edu.sc edu.sd edu.sg edu.sl edu.sn edu.so edu.ss edu.st edu.sv edu.sy edu.tj edu.tm edu.to edu.tr edu.tt edu.tw edu.ua edu.ug edu.uy edu.vc edu.ve edu.vg edu.vn edu.vu edu.ws edu.ye edu.za edu.zm educator.aero edugit.io ee.cd ee.eu.org eek.jp eero-stage.online eero.online egersund.no egoism.jp ehime.jp eid.no eidfjord.no eidsberg.no eidskog.no eidsvoll.no eigersund.no eiheiji.fukui.jp ekloges.cy elastic.k2.cloud elasticbeanstalk.com elblag.pl elementor.cloud elementor.cool elf.site eliv-api.kr eliv-cdn.kr eliv-dns.kr elk.pl elverum.no emb.kw embaixada.st embetsu.hokkaido.jp emergency.aero emergent.cloud emergent.host emilia-romagna.it emiliaromagna.it emp.br emprende.ve empresa.bo emr.it emrappui-prod.af-south-1.amazonaws.com emrappui-prod.ap-east-1.amazonaws.com emrappui-prod.ap-northeast-1.amazonaws.com emrappui-prod.ap-northeast-2.amazonaws.com emrappui-prod.ap-northeast-3.amazonaws.com emrappui-prod.ap-south-1.amazonaws.com emrappui-prod.ap-south-2.amazonaws.com emrappui-prod.ap-southeast-1.amazonaws.com emrappui-prod.ap-southeast-2.amazonaws.com emrappui-prod.ap-southeast-3.amazonaws.com emrappui-prod.ap-southeast-4.amazonaws.com emrappui-prod.ca-central-1.amazonaws.com emrappui-prod.ca-west-1.amazonaws.com emrappui-prod.cn-north-1.amazonaws.com.cn emrappui-prod.cn-northwest-1.amazonaws.com.cn emrappui-prod.eu-central-1.amazonaws.com emrappui-prod.eu-central-2.amazonaws.com emrappui-prod.eu-north-1.amazonaws.com emrappui-prod.eu-south-1.amazonaws.com emrappui-prod.eu-south-2.amazonaws.com emrappui-prod.eu-west-1.amazonaws.com emrappui-prod.eu-west-2.amazonaws.com emrappui-prod.eu-west-3.amazonaws.com emrappui-prod.il-central-1.amazonaws.com emrappui-prod.me-central-1.amazonaws.com emrappui-prod.me-south-1.amazonaws.com emrappui-prod.sa-east-1.amazonaws.com emrappui-prod.us-east-1.amazonaws.com emrappui-prod.us-east-2.amazonaws.com emrappui-prod.us-gov-east-1.amazonaws.com emrappui-prod.us-gov-west-1.amazonaws.com emrappui-prod.us-west-1.amazonaws.com emrappui-prod.us-west-2.amazonaws.com emrnotebooks-prod.af-south-1.amazonaws.com emrnotebooks-prod.ap-east-1.amazonaws.com emrnotebooks-prod.ap-northeast-1.amazonaws.com emrnotebooks-prod.ap-northeast-2.amazonaws.com emrnotebooks-prod.ap-northeast-3.amazonaws.com emrnotebooks-prod.ap-south-1.amazonaws.com emrnotebooks-prod.ap-south-2.amazonaws.com emrnotebooks-prod.ap-southeast-1.amazonaws.com emrnotebooks-prod.ap-southeast-2.amazonaws.com emrnotebooks-prod.ap-southeast-3.amazonaws.com emrnotebooks-prod.ap-southeast-4.amazonaws.com emrnotebooks-prod.ca-central-1.amazonaws.com emrnotebooks-prod.ca-west-1.amazonaws.com emrnotebooks-prod.cn-north-1.amazonaws.com.cn emrnotebooks-prod.cn-northwest-1.amazonaws.com.cn emrnotebooks-prod.eu-central-1.amazonaws.com emrnotebooks-prod.eu-central-2.amazonaws.com emrnotebooks-prod.eu-north-1.amazonaws.com emrnotebooks-prod.eu-south-1.amazonaws.com emrnotebooks-prod.eu-south-2.amazonaws.com emrnotebooks-prod.eu-west-1.amazonaws.com emrnotebooks-prod.eu-west-2.amazonaws.com emrnotebooks-prod.eu-west-3.amazonaws.com emrnotebooks-prod.il-central-1.amazonaws.com emrnotebooks-prod.me-central-1.amazonaws.com emrnotebooks-prod.me-south-1.amazonaws.com emrnotebooks-prod.sa-east-1.amazonaws.com emrnotebooks-prod.us-east-1.amazonaws.com emrnotebooks-prod.us-east-2.amazonaws.com emrnotebooks-prod.us-gov-east-1.amazonaws.com emrnotebooks-prod.us-gov-west-1.amazonaws.com emrnotebooks-prod.us-west-1.amazonaws.com emrnotebooks-prod.us-west-2.amazonaws.com emrstudio-prod.af-south-1.amazonaws.com emrstudio-prod.ap-east-1.amazonaws.com emrstudio-prod.ap-northeast-1.amazonaws.com emrstudio-prod.ap-northeast-2.amazonaws.com emrstudio-prod.ap-northeast-3.amazonaws.com emrstudio-prod.ap-south-1.amazonaws.com emrstudio-prod.ap-south-2.amazonaws.com emrstudio-prod.ap-southeast-1.amazonaws.com emrstudio-prod.ap-southeast-2.amazonaws.com emrstudio-prod.ap-southeast-3.amazonaws.com emrstudio-prod.ap-southeast-4.amazonaws.com emrstudio-prod.ca-central-1.amazonaws.com emrstudio-prod.ca-west-1.amazonaws.com emrstudio-prod.cn-north-1.amazonaws.com.cn emrstudio-prod.cn-northwest-1.amazonaws.com.cn emrstudio-prod.eu-central-1.amazonaws.com emrstudio-prod.eu-central-2.amazonaws.com emrstudio-prod.eu-north-1.amazonaws.com emrstudio-prod.eu-south-1.amazonaws.com emrstudio-prod.eu-south-2.amazonaws.com emrstudio-prod.eu-west-1.amazonaws.com emrstudio-prod.eu-west-2.amazonaws.com emrstudio-prod.eu-west-3.amazonaws.com emrstudio-prod.il-central-1.amazonaws.com emrstudio-prod.me-central-1.amazonaws.com emrstudio-prod.me-south-1.amazonaws.com emrstudio-prod.sa-east-1.amazonaws.com emrstudio-prod.us-east-1.amazonaws.com emrstudio-prod.us-east-2.amazonaws.com emrstudio-prod.us-gov-east-1.amazonaws.com emrstudio-prod.us-gov-west-1.amazonaws.com emrstudio-prod.us-west-1.amazonaws.com emrstudio-prod.us-west-2.amazonaws.com en.it ena.gifu.jp encoreapi.com encr.app endofinternet.net endofinternet.org endoftheinternet.org enebakk.no enf.br eng.br eng.ec eng.jo eng.pro engerdal.no engine.aero engineer.aero eniwa.hokkaido.jp enna.it ens.tn enscaled.sg ent.platform.sh enterprisecloud.nu entertainment.aero entrypages.net equipment.aero er.in erimo.hokkaido.jp erotica.hu erotika.hu erp.dev es-1.axarnet.cloud es.eu.org es.gov.br es.kr es.leg.br esan.hokkaido.jp esashi.hokkaido.jp esm.ec esp.br est-a-la-maison.com est-a-la-masion.com est-le-patron.com est-mon-blogueur.com est.pr etajima.hiroshima.jp etc.br eti.br etne.no etnedal.no eu-1.evennode.com eu-2.evennode.com eu-3.evennode.com eu-4.evennode.com eu-central-1.elasticbeanstalk.com eu-central-2.elasticbeanstalk.com eu-north-1.elasticbeanstalk.com eu-south-1.elasticbeanstalk.com eu-south-2.elasticbeanstalk.com eu-west-1.convex.cloud eu-west-1.convex.site eu-west-1.elasticbeanstalk.com eu-west-2.elasticbeanstalk.com eu-west-3.elasticbeanstalk.com eu.cc eu.com eu.encoway.cloud eu.int eu.meteorapp.com eu.ngrok.io eu.org eu.platform.sh eu.pythonanywhere.com eu.smithbox.dev eu.vesence.app eu1-plenit.com eun.eg eureka.zone eurodir.ru evenassi.no evenes.no evje-og-hornnes.no exchange.aero exe.xyz execute-api.af-south-1.amazonaws.com execute-api.ap-east-1.amazonaws.com execute-api.ap-northeast-1.amazonaws.com execute-api.ap-northeast-2.amazonaws.com execute-api.ap-northeast-3.amazonaws.com execute-api.ap-south-1.amazonaws.com execute-api.ap-south-2.amazonaws.com execute-api.ap-southeast-1.amazonaws.com execute-api.ap-southeast-2.amazonaws.com execute-api.ap-southeast-3.amazonaws.com execute-api.ap-southeast-4.amazonaws.com execute-api.ap-southeast-5.amazonaws.com execute-api.ca-central-1.amazonaws.com execute-api.ca-west-1.amazonaws.com execute-api.cn-north-1.amazonaws.com.cn execute-api.cn-northwest-1.amazonaws.com.cn execute-api.eu-central-1.amazonaws.com execute-api.eu-central-2.amazonaws.com execute-api.eu-north-1.amazonaws.com execute-api.eu-south-1.amazonaws.com execute-api.eu-south-2.amazonaws.com execute-api.eu-west-1.amazonaws.com execute-api.eu-west-2.amazonaws.com execute-api.eu-west-3.amazonaws.com execute-api.il-central-1.amazonaws.com execute-api.me-central-1.amazonaws.com execute-api.me-south-1.amazonaws.com execute-api.sa-east-1.amazonaws.com execute-api.us-east-1.amazonaws.com execute-api.us-east-2.amazonaws.com execute-api.us-gov-east-1.amazonaws.com execute-api.us-gov-west-1.amazonaws.com execute-api.us-west-1.amazonaws.com execute-api.us-west-2.amazonaws.com exnet.su experts-comptables.fr expo.app express.aero ezproxy.kuleuven.be f.bg f.se f5.si faable.link fakefur.jp fam.pk familyds.com familyds.net familyds.org fantasyleague.cc far.br farsund.no fashionstore.jp fastedge.app fastly-edge.com fastly-terrarium.com fastlylb.net fastvps-server.com fastvps.host fastvps.site fauske.no fbx-os.fr fbxos.fr fc.it fe.it federation.aero fedje.no fedorainfracloud.org fedorapeople.org feedback.ac feira.br fem.jp fentiger.mythic-beasts.com fermo.it ferrara.it ferrite.run feste-ip.net fet.no fetsund.no fg.it fh-muenster.io fh.se fhs.no fhsk.se fhv.se fi.cloudplatform.fi fi.cr fi.eu.org fi.it fie.ee figma-gov.site figma.site file.core.usgovcloudapi.net file.core.windows.net filegear-sg.me filegear.me film.hu fin.ec fin.in fin.tn finnoy.no firebaseapp.com firenze.it firewall-gateway.com firewall-gateway.de firewall-gateway.net firewalledreplit.co firm.dk firm.ht firm.in firm.nf firm.ng firm.ro firm.ve fitjar.no fj.cn fj.kg fjaler.no fjell.no fl.us fla.no flakstad.no flatanger.no fldrv.com flekkefjord.no flesberg.no flier.jp flight.aero flog.br flop.jp floppy.jp flora.no florence.it floripa.br floro.no flt.cloud.muni.cz flutterflow.app fly.dev flypod.page fm.br fm.it fm.jo fm.no fn.amba.host fnc.fr-par.scw.cloud fnd.br foggia.it folkebibl.no folldal.no fool.jp for-better.biz for-more.biz for-our.info for-some.biz for-the.biz forde.no forgeblocks.com forgot.her.name forgot.his.name forks.wa.us forli-cesena.it forlicesena.it forms.ac forsand.no fortal.br forum.hu forumz.info fosnes.no fot.br fot.ec foundable.app foz.br fr-1.paas.massivegrid.net fr-par-1.baremetal.scw.cloud fr-par-2.baremetal.scw.cloud fr.eu.org fr.it fra1-de.cloudjiffy.net frame.awenusercontent.com frame.claudeusercontent.com framer.ai framer.app framer.media framer.photos framer.website framer.wiki framercanvas.com framersandbox.com frana.no francecentral-01.azurewebsites.net francesouth-01.azurewebsites.net fredrikstad.no freebox-os.com freebox-os.fr freeboxos.com freeboxos.fr freeddns.org freeddns.us freedesktop.org freemyip.com freesite.host freetls.fastly.net freight.aero frenchkiss.jp freshasite.com friuli-v-giulia.it friuli-ve-giulia.it friuli-vegiulia.it friuli-venezia-giulia.it friuli-veneziagiulia.it friuli-vgiulia.it friuliv-giulia.it friulive-giulia.it friulivegiulia.it friulivenezia-giulia.it friuliveneziagiulia.it friulivgiulia.it frmr.app frmr.build frmr.link frmr.run frogn.no froland.no from-ak.com from-al.com from-ar.com from-az.net from-ca.com from-co.net from-ct.com from-dc.com from-de.com from-fl.com from-ga.com from-hi.com from-ia.com from-id.com from-il.com from-in.com from-ks.com from-ky.com from-la.net from-ma.com from-md.com from-me.org from-mi.com from-mn.com from-mo.com from-ms.com from-mt.com from-nc.com from-nd.com from-ne.com from-nh.com from-nj.com from-nm.com from-nv.com from-ny.net from-oh.com from-ok.com from-or.com from-pa.com from-pr.com from-ri.com from-sc.com from-sd.com from-tn.com from-tx.com from-ut.com from-va.com from-vt.com from-wa.com from-wi.com from-wv.com from-wy.com from.hr from.tv frontend.encr.app frosinone.it frosta.no froya.no fs.kg fspages.org fst.br ftpaccess.cc fuchu.hiroshima.jp fuchu.tokyo.jp fuchu.toyama.jp fudai.iwate.jp fuefuki.yamanashi.jp fuel.aero fuettertdasnetz.de fuji.shizuoka.jp fujieda.shizuoka.jp fujiidera.osaka.jp fujikawa.shizuoka.jp fujikawa.yamanashi.jp fujikawaguchiko.yamanashi.jp fujimi.nagano.jp fujimi.saitama.jp fujimino.saitama.jp fujinomiya.shizuoka.jp fujioka.gunma.jp fujisato.akita.jp fujisawa.iwate.jp fujisawa.kanagawa.jp fujishiro.ibaraki.jp fujiyoshida.yamanashi.jp fukagawa.hokkaido.jp fukaya.saitama.jp fukuchi.fukuoka.jp fukuchiyama.kyoto.jp fukudomi.saga.jp fukui.fukui.jp fukui.jp fukumitsu.toyama.jp fukuoka.jp fukuroi.shizuoka.jp fukusaki.hyogo.jp fukushima.fukushima.jp fukushima.hokkaido.jp fukushima.jp fukuyama.hiroshima.jp funabashi.chiba.jp funagata.yamagata.jp funahashi.toyama.jp functions.fnc.fr-par.scw.cloud funnels.cx fuoisku.no fuossko.no furano.hokkaido.jp furry.biz furubira.hokkaido.jp furudono.fukushima.jp furukawa.miyagi.jp fusa.no fusebase.site fuso.aichi.jp fussa.tokyo.jp futaba.fukushima.jp futsu.nagasaki.jp futtsu.chiba.jp futurehosting.at futuremailing.at fvg.it fylkesbibl.no fyresdal.no g.bg g.se g12.br ga.us gadget.app gadget.host gaivuotna.no gal.ec galsa.no gamagori.aichi.jp game-host.org game-server.cc game.tw games.hu gamo.shiga.jp gamvik.no gangaviika.no gangwon.kr gaular.no gausdal.no gb.net gc.ca gcorecdn.com gcp.databricksapps.com gd.cn gda.pl gdansk.pl gdynia.pl ge.it geek.nz geekgalaxy.com gehirn.ne.jp geisei.kochi.jp gen.in gen.mi.us gen.ng gen.nz gen.tr genkai.saga.jp genoa.it genova.it gentapps.com gentlentapis.com geo.br georgia.su germanynorth-01.azurewebsites.net germanywestcentral-01.azurewebsites.net getadri.app getmyip.com gets-it.net ggf.br ggff.net gh.srv.us gialai.vn giehtavuoatna.no gielda.no gifu.gifu.jp gifu.jp gig-harbor.wa.us giize.com gildeskal.no ginan.gifu.jp ginowan.okinawa.jp ginoza.okinawa.jp ginta.page girlfriend.jp girly.jp giske.no git-pages.rit.edu git-repos.de gitbook.io github.app github.io githubpreview.dev githubusercontent.com gitlab.io gitmoap.page gitpage.si gjemnes.no gjerdrum.no gjerstad.no gjesdal.no gjovik.no gkp.pk gl.srv.us gleeze.com glideos.app gliding.aero glitch.me gliwice.pl global.prod.fastly.net global.ssl.fastly.net glogow.pl gloomy.jp gloppen.no glug.org.uk gmina.pl gniezno.pl go.amba.host go.biz.ng go.ci go.cr go.dyndns.org go.gov.br go.id go.it go.jp go.ke go.kr go.leg.br go.th go.tj go.tz go.ug gob.ar gob.bo gob.cl gob.cu gob.do gob.ec gob.es gob.gt gob.hn gob.mx gob.ni gob.pa gob.pe gob.pk gob.sv gob.ve gobo.wakayama.jp godaddysites.com godo.gifu.jp gog.pk goiania.br goip.de gojome.akita.jp gok.pk gokase.miyazaki.jp gol.no golffan.us gonna.jp gonohe.aomori.jp googleapis.com googlecode.com gop.pk gorizia.it gorlice.pl gos.pk gose.nara.jp gosen.niigata.jp goshiki.hyogo.jp gotdns.ch gotdns.com gotdns.org gotemba.shizuoka.jp goto.nagasaki.jp gotpantheon.com gotsu.shimane.jp goupile.fr gouv.ci gouv.fr gouv.ht gouv.km gouv.ml gouv.sn gov.ac gov.ae gov.af gov.al gov.ao gov.ar gov.as gov.au gov.az gov.ba gov.bb gov.bd gov.bf gov.bh gov.bm gov.bn gov.br gov.bs gov.bt gov.bw gov.by gov.bz gov.cd gov.cl gov.cm gov.cn gov.co gov.cx gov.cy gov.cz gov.de gov.dm gov.do gov.dz gov.ec gov.ee gov.eg gov.et gov.fj gov.gd gov.ge gov.gh gov.gi gov.gn gov.gr gov.gu gov.gy gov.hk gov.ie gov.il gov.in gov.io gov.iq gov.ir gov.it gov.jo gov.kg gov.kh gov.ki gov.km gov.kn gov.kp gov.kw gov.kz gov.la gov.lb gov.lc gov.lk gov.lr gov.ls gov.lt gov.lv gov.ly gov.ma gov.me gov.mg gov.mk gov.ml gov.mn gov.mo gov.mr gov.ms gov.mu gov.mv gov.mw gov.my gov.mz gov.na gov.nc.tr gov.ng gov.nl gov.nr gov.om gov.ph gov.pk gov.pl gov.pn gov.pr gov.ps gov.pt gov.pw gov.py gov.qa gov.rs gov.ru gov.rw gov.sa gov.sb gov.sc gov.scot gov.sd gov.sg gov.sh gov.sl gov.so gov.ss gov.sx gov.sy gov.tj gov.tl gov.tm gov.tn gov.to gov.tr gov.tt gov.tw gov.ua gov.ug gov.uk gov.vc gov.ve gov.vn gov.ws gov.ye gov.za gov.zm gov.zw government.aero govt.nz gr.com gr.eu.org gr.it gr.jp grafana-dev.net grajewo.pl gran.no grane.no granvin.no graphic.design gratangen.no grayjayleagues.com greater.jp grebedoc.dev greta.fr greybull.site grimstad.no griw.gov.pl grok.me groks-the.info groks-this.info grondar.za grong.no grosseto.it groundhandling.aero group.aero grozny.ru grozny.su grp.lk gru.br grue.no gs.aa.no gs.ah.no gs.bu.no gs.cn gs.fm.no gs.hl.no gs.hm.no gs.jan-mayen.no gs.mr.no gs.nl.no gs.nt.no gs.of.no gs.ol.no gs.oslo.no gs.rl.no gs.sf.no gs.st.no gs.svalbard.no gs.tm.no gs.tr.no gs.va.no gs.vf.no gsj.bz gsm.pl gu.cc gu.us guam.gu gub.uy gujarat.in gujo.gifu.jp gulen.no gunma.jp guovdageaidnu.no gushikami.okinawa.jp gv.ao gv.at gv.uy gv.vc gwangju.kr gx.cn gye.ec gyeongbuk.kr gyeonggi.kr gyeongnam.kr gyokuto.kumamoto.jp gz.cn h.bg h.se ha.cn ha.no habikino.osaka.jp habmer.no haboro.hokkaido.jp hacca.jp hachijo.tokyo.jp hachinohe.aomori.jp hachioji.tokyo.jp hachirogata.akita.jp hackclub.app hadano.kanagawa.jp hadsel.no haebaru.okinawa.jp haga.tochigi.jp hagebostad.no hagi.yamaguchi.jp hagiang.vn haibara.shizuoka.jp haiduong.vn haiphong.vn hakata.fukuoka.jp hakodate.hokkaido.jp hakone.kanagawa.jp hakuba.nagano.jp hakui.ishikawa.jp hakusan.ishikawa.jp halden.no half.host halfmoon.jp halsa.no ham-radio-op.net hamada.shimane.jp hamamatsu.shizuoka.jp hamar.no hamaroy.no hamatama.saga.jp hamatonbetsu.hokkaido.jp hammarfeasta.no hammerfest.no hamura.tokyo.jp hanam.vn hanamaki.iwate.jp hanamigawa.chiba.jp hanawa.fukushima.jp handa.aichi.jp handcrafted.jp hanggliding.aero hannan.osaka.jp hanno.saitama.jp hanoi.vn hanyu.saitama.jp hapmir.no happou.akita.jp hara.nagano.jp haram.no hareid.no harima.hyogo.jp harstad.no hasama.oita.jp hasami.nagasaki.jp hashbang.sh hashikami.aomori.jp hashima.gifu.jp hashimoto.wakayama.jp hasuda.saitama.jp hasura-app.io hasura.app hasvik.no hateblo.jp hatenablog.com hatenablog.jp hatenadiary.com hatenadiary.jp hatenadiary.org hatinh.vn hatogaya.saitama.jp hatoyama.saitama.jp hatsukaichi.hiroshima.jp hattfjelldal.no haugesund.no haugiang.vn hayakawa.yamanashi.jp hayashima.okayama.jp hazu.aichi.jp hb.cldmail.ru hb.cn he.cn health-carereform.com health.nz health.vn heavy.jp heguri.nara.jp heimdns.de heimdns.online heiyu.space hekinan.aichi.jp helioho.st heliohost.us hemne.no hemnes.no hemsedal.no hepforge.org her.jp herad.no hercules-dev.com here-apps.io here-for-more.info here.now herokuapp.com heroy.more-og-romsdal.no heroy.nordland.no heteml.net heyflow.page heyflow.site hf.space hi.cn hi.us hicam.net hichiso.gifu.jp hida.gifu.jp hidaka.hokkaido.jp hidaka.kochi.jp hidaka.saitama.jp hidaka.wakayama.jp hidns.cc hidns.co hidns.vip higashi.fukuoka.jp higashi.fukushima.jp higashi.okinawa.jp higashiagatsuma.gunma.jp higashichichibu.saitama.jp higashihiroshima.hiroshima.jp higashiizu.shizuoka.jp higashiizumo.shimane.jp higashikagawa.kagawa.jp higashikagura.hokkaido.jp higashikawa.hokkaido.jp higashikurume.tokyo.jp higashimatsushima.miyagi.jp higashimatsuyama.saitama.jp higashimurayama.tokyo.jp higashinaruse.akita.jp higashine.yamagata.jp higashiomi.shiga.jp higashiosaka.osaka.jp higashishirakawa.gifu.jp higashisumiyoshi.osaka.jp higashitsuno.kochi.jp higashiura.aichi.jp higashiyama.kyoto.jp higashiyamato.tokyo.jp higashiyodogawa.osaka.jp higashiyoshino.nara.jp hiho.jp hiji.oita.jp hikari.yamaguchi.jp hikawa.shimane.jp hikimi.shimane.jp hikone.shiga.jp himeji.hyogo.jp himeshima.oita.jp himi.toyama.jp hino.tokyo.jp hino.tottori.jp hinode.tokyo.jp hinohara.tokyo.jp hioki.kagoshima.jp hippy.jp hirado.nagasaki.jp hiraizumi.iwate.jp hirakata.osaka.jp hiranai.aomori.jp hirara.okinawa.jp hirata.fukushima.jp hiratsuka.kanagawa.jp hiraya.nagano.jp hirogawa.wakayama.jp hirokawa.fukuoka.jp hirono.fukushima.jp hirono.iwate.jp hiroo.hokkaido.jp hirosaki.aomori.jp hiroshima.jp hisayama.fukuoka.jp hita.oita.jp hitachi.ibaraki.jp hitachinaka.ibaraki.jp hitachiomiya.ibaraki.jp hitachiota.ibaraki.jp hitra.no hizen.saga.jp hjartdal.no hjelmeland.no hk.cn hk.com hk.org hl.cn hl.no hlx.live hlx.page hm.no hn.cn hoabinh.vn hobby-site.com hobby-site.org hobol.no hof.no hofu.yamaguchi.jp hokkaido.jp hokksund.no hokuryu.hokkaido.jp hokuto.hokkaido.jp hokuto.yamanashi.jp hol.no hole.no holmestrand.no holtalen.no holy.jp home-webserver.de home.arpa home.dyndns.org home64.de homebuilt.aero homedns.org homeftp.net homeftp.org homeip.net homelinux.com homelinux.net homelinux.org homesecuritymac.com homesecuritypc.com homesklep.pl homeunix.com homeunix.net homeunix.org honai.ehime.jp honbetsu.hokkaido.jp honefoss.no hongo.hiroshima.jp honjo.akita.jp honjo.saitama.jp honjyo.akita.jp hoplix.shop hopto.me hopto.org hoquiam.wa.us hornindal.no horokanai.hokkaido.jp horonobe.hokkaido.jp horten.no hosp.uk hosted-by-files.com hostedpi.com hostilo.page hosting-cluster.nl hosting.agentlab.page hosting.agentlab.run hostney.app hostney.cloud hostyhosting.io hotel.hu hotel.lk hotel.tz hotelwithflight.com hoyanger.no hoylandet.no hr.eu.org hra.health hrsn.dev hs.kr hstgr.cloud html2site.com httpbin.org hu.eu.org hu.net hue.vn huissier-justice.fr hungry.jp hungyen.vn hurdal.no hurum.no hvaler.no hyllestad.no hyogo.jp hypernode.io hyuga.miyazaki.jp i.bg i.ng i.ph i.se i234.me ia.bo ia.br ia.us ia.ve iamallama.com ibara.okayama.jp ibaraki.ibaraki.jp ibaraki.jp ibaraki.osaka.jp ibestad.no ibigawa.gifu.jp ibr.ec ibxos.it ic.gov.pl ichiba.tokushima.jp ichihara.chiba.jp ichikai.tochigi.jp ichikawa.chiba.jp ichikawa.hyogo.jp ichikawamisato.yamanashi.jp ichinohe.iwate.jp ichinomiya.aichi.jp ichinomiya.chiba.jp ichinoseki.iwate.jp icp0.io icp1.io icurus.jp id.au id.bd id.cv id.firewalledreplit.co id.fj id.forgerock.io id.ir id.lv id.ly id.repl.co id.replit.app id.us id.vn ide.kyoto.jp idf.il idrett.no idv.hk idv.tw ie.eu.org if.ua ifr.fr-par.scw.cloud ifr.nl-ams.scw.cloud ifr.pl-waw.scw.cloud iglesias-carbonia.it iglesiascarbonia.it iheya.okinawa.jp iida.nagano.jp iide.yamagata.jp iijima.nagano.jp iitate.fukushima.jp iiyama.nagano.jp iizuka.fukuoka.jp iizuna.nagano.jp ikaruga.nara.jp ikata.ehime.jp ikawa.akita.jp ikeda.fukui.jp ikeda.gifu.jp ikeda.hokkaido.jp ikeda.nagano.jp ikeda.osaka.jp iki.fi iki.nagasaki.jp ikoma.nara.jp ikusaka.nagano.jp il-central-1.elasticbeanstalk.com il.eu.org il.us ilawa.pl iliadboxos.it ilovecollege.info im.it imabari.ehime.jp imakane.hokkaido.jp imari.saga.jp imb.br imizu.toyama.jp imperia.it in-addr.arpa in-berlin.de in-brb.de in-butter.de in-dsl.de in-dsl.net in-dsl.org in-the-band.net in-vpn.de in-vpn.net in-vpn.org in.eu.org in.net in.ngrok.io in.ni in.rs in.th in.ua in.us ina.ibaraki.jp ina.nagano.jp ina.saitama.jp inabe.mie.jp inagawa.hyogo.jp inagi.tokyo.jp inami.toyama.jp inami.wakayama.jp inashiki.ibaraki.jp inatsuki.fukuoka.jp inawashiro.fukushima.jp inazawa.aichi.jp inc.hk incheon.kr ind.br ind.gt ind.in ind.kw ind.tn independent-commission.uk independent-inquest.uk independent-inquiry.uk independent-panel.uk independent-review.uk inderoy.no indevs.in indiasouthcentral-01.azurewebsites.net indigena.bo indonesiacentral-01.azurewebsites.net industria.bo ine.kyoto.jp inf.br inf.cu inf.mk inf.ua info.az info.bb info.bd info.bj info.bo info.cx info.ec info.eg info.et info.fj info.gu info.ht info.hu info.in info.ke info.ki info.la info.ls info.ml info.mv info.nf info.ni info.nr info.pl info.pr info.ro info.sd info.tn info.tr info.tt info.tz info.ve info.vn info.zm infusion-ai.cloud ing.pa ingatlan.hu ino.kochi.jp inst.ml instance.datadetect.com instances.spawn.cc insurance.aero int.apple int.ar int.az int.bo int.ci int.cv int.eu.org int.in int.la int.lk int.mv int.mw int.ni int.pt int.ru int.tj int.ve int.vn int.yt internet-dns.de internet.in intl.tn intouch.email inuyama.aichi.jp inzai.chiba.jp io.in io.kr io.noc.ruhr-uni-bochum.de io.vn iobb.net iopsys.se ip-ddns.com ip-dynamic.org ip.linodeusercontent.com ip6.arpa ipdisk.co.kr ipfs.io ipfs.nftstorage.link ipfs.storacha.link ipfs.w3s.link ipifony.net iptime.org ipv64.de ipv64.net iqhs.pl ir.md iran.liara.run iris.arpa iruma.saitama.jp is-a-anarchist.com is-a-blogger.com is-a-bookkeeper.com is-a-bruinsfan.org is-a-bulls-fan.com is-a-candidate.org is-a-caterer.com is-a-celticsfan.org is-a-chef.com is-a-chef.net is-a-chef.org is-a-conservative.com is-a-cpa.com is-a-cubicle-slave.com is-a-democrat.com is-a-designer.com is-a-doctor.com is-a-financialadvisor.com is-a-fullstack.dev is-a-geek.com is-a-geek.net is-a-geek.org is-a-good.dev is-a-green.com is-a-guru.com is-a-hard-worker.com is-a-hunter.com is-a-knight.org is-a-landscaper.com is-a-lawyer.com is-a-liberal.com is-a-libertarian.com is-a-linux-user.org is-a-llama.com is-a-musician.com is-a-nascarfan.com is-a-nurse.com is-a-painter.com is-a-patsfan.org is-a-personaltrainer.com is-a-photographer.com is-a-player.com is-a-republican.com is-a-rockstar.com is-a-socialist.com is-a-soxfan.org is-a-student.com is-a-teacher.com is-a-techie.com is-a-therapist.com is-a.dev is-a.si is-an-accountant.com is-an-actor.com is-an-actress.com is-an-anarchist.com is-an-artist.com is-an-engineer.com is-an-entertainer.com is-by.us is-certified.com is-cool.dev is-found.org is-gone.com is-into-anime.com is-into-cars.com is-into-cartoons.com is-into-games.com is-leet.com is-local.org is-lost.org is-not-a.dev is-not-certified.com is-saved.org is-slick.com is-uberleet.com is-very-bad.org is-very-evil.org is-very-good.org is-very-nice.org is-very-sweet.org is-with-theband.com is.eu.org is.gov.pl is.here.io is.it isa-geek.com isa-geek.net isa-geek.org isa-hockeynut.com isa.kagoshima.jp isa.us isahaya.nagasaki.jp ise.mie.jp isehara.kanagawa.jp isen.kagoshima.jp isernia.it iserv.dev iserv.host iservschule.de isesaki.gunma.jp ishigaki.okinawa.jp ishikari.hokkaido.jp ishikawa.fukushima.jp ishikawa.jp ishikawa.okinawa.jp ishinomaki.miyagi.jp isla.pr ispmanager.name israelcentral-01.azurewebsites.net israelnorthwest-01.azurewebsites.net isshiki.aichi.jp issmarterthanyou.com isteingeek.de istmein.de isumi.chiba.jp it.ao it.bd it.com it.eu.org it.kr it1.eur.aruba.jenv-aruba.cloud it1.jenv-aruba.cloud itabashi.tokyo.jp itako.ibaraki.jp itakura.gunma.jp italynorth-01.azurewebsites.net itami.hyogo.jp itano.tokushima.jp itayanagi.aomori.jp itcouldbewor.se itigo.jp ito.shizuoka.jp itoigawa.niigata.jp itoman.okinawa.jp its.me ivano-frankivsk.ua ivanovo.su iveland.no ivgu.no ivory.ne.jp iwade.wakayama.jp iwafune.tochigi.jp iwaizumi.iwate.jp iwaki.fukushima.jp iwakuni.yamaguchi.jp iwakura.aichi.jp iwama.ibaraki.jp iwamizawa.hokkaido.jp iwanai.hokkaido.jp iwanuma.miyagi.jp iwata.shizuoka.jp iwate.iwate.jp iwate.jp iwatsuki.saitama.jp iwi.nz iyo.ehime.jp iz.hr izena.okinawa.jp izu.shizuoka.jp izumi.kagoshima.jp izumi.osaka.jp izumiotsu.osaka.jp izumisano.osaka.jp izumizaki.fukushima.jp izumo.shimane.jp izumozaki.niigata.jp izunokuni.shizuoka.jp j.bg j.layershift.co.uk j.scaleforce.com.cy j.scaleforce.net jab.br jambyl.su jampa.br jan-mayen.no japaneast-01.azurewebsites.net japanwest-01.azurewebsites.net jaworzno.pl jc.neen.it jcloud-ver-jpc.ik-server.com jcloud.ik-server.com jcloud.kz jdevcloud.com jdf.br jed.wafaicloud.com jeez.jp jeju.kr jelastic.dogado.eu jelastic.saveincloud.net jelastic.team jele.cloud jele.club jele.host jele.io jele.site jelenia-gora.pl jellybean.jp jeonbuk.kr jeonnam.kr jessheim.no jevnaker.no jgora.pl jinsekikogen.hiroshima.jp jioindiacentral-01.azurewebsites.net jioindiawest-01.azurewebsites.net jl.cn jls-sto1.elastx.net jls-sto2.elastx.net jls-sto3.elastx.net joboji.iwate.jp joetsu.niigata.jp jogasz.hu johana.toyama.jp joinmc.link joinville.br jolster.no jondal.no jor.br jorpeland.no joso.ibaraki.jp jote.cloud jotelulu.cloud journal.aero journalist.aero jouwweb.site joyo.kyoto.jp jozi.biz jp.eu.org jp.jp4.object.ncpstorage.com jp.jp4.object.private.ncpstorage.com jp.jp5.object.ncpstorage.com jp.jp5.object.private.ncpstorage.com jp.net jp.ngrok.io jp.object.ncpstorage.com jp.object.private.ncpstorage.com jpn.com jpn.org js.cn js.org js.wpenginepowered.com ju.mp jur.pro jus.br jx.cn k.bg k.se k12.ak.us k12.al.us k12.ar.us k12.as.us k12.az.us k12.ca.us k12.co.us k12.ct.us k12.dc.us k12.ec k12.fl.us k12.ga.us k12.gu.us k12.ia.us k12.id.us k12.il k12.il.us k12.in.us k12.ks.us k12.ky.us k12.la.us k12.ma.us k12.md.us k12.me.us k12.mi.us k12.mn.us k12.mo.us k12.ms.us k12.mt.us k12.nc.us k12.ne.us k12.nh.us k12.nj.us k12.nm.us k12.nv.us k12.ny.us k12.oh.us k12.ok.us k12.or.us k12.pa.us k12.pr.us k12.sc.us k12.tn.us k12.tr k12.tx.us k12.ut.us k12.va.us k12.vi k12.vi.us k12.vt.us k12.wa.us k12.wi.us k12.wy.us k8s.fr-par.scw.cloud k8s.nl-ams.scw.cloud k8s.pl-waw.scw.cloud k8s.scw.cloud kaas.gg kadena.okinawa.jp kadogawa.miyazaki.jp kadoma.osaka.jp kafjord.no kafk.fr-par.scw.cloud kafk.nl-ams.scw.cloud kafk.pl-waw.scw.cloud kaga.ishikawa.jp kagami.kochi.jp kagamiishi.fukushima.jp kagamino.okayama.jp kagawa.jp kagoshima.jp kagoshima.kagoshima.jp kaho.fukuoka.jp kahoku.ishikawa.jp kahoku.yamagata.jp kai.yamanashi.jp kainan.tokushima.jp kainan.wakayama.jp kaisei.kanagawa.jp kaita.hiroshima.jp kaizuka.osaka.jp kakamigahara.gifu.jp kakegawa.shizuoka.jp kakinoki.shimane.jp kakogawa.hyogo.jp kakuda.miyagi.jp kalisz.pl kalmykia.ru kalmykia.su kaluga.su kamagaya.chiba.jp kamaishi.iwate.jp kamakura.kanagawa.jp kameoka.kyoto.jp kameyama.mie.jp kami.kochi.jp kami.miyagi.jp kamiamakusa.kumamoto.jp kamifurano.hokkaido.jp kamigori.hyogo.jp kamiichi.toyama.jp kamiizumi.saitama.jp kamijima.ehime.jp kamikawa.hokkaido.jp kamikawa.hyogo.jp kamikawa.saitama.jp kamikitayama.nara.jp kamikoani.akita.jp kamimine.saga.jp kaminokawa.tochigi.jp kaminoyama.yamagata.jp kamioka.akita.jp kamisato.saitama.jp kamishihoro.hokkaido.jp kamisu.ibaraki.jp kamisunagawa.hokkaido.jp kamitonda.wakayama.jp kamitsue.oita.jp kamo.kyoto.jp kamo.niigata.jp kamoenai.hokkaido.jp kamogawa.chiba.jp kanagawa.jp kanan.osaka.jp kanazawa.ishikawa.jp kanegasaki.iwate.jp kaneyama.fukushima.jp kaneyama.yamagata.jp kani.gifu.jp kanie.aichi.jp kanmaki.nara.jp kanna.gunma.jp kannami.shizuoka.jp kanonji.kagawa.jp kanoya.kagoshima.jp kanra.gunma.jp kanuma.tochigi.jp kanzaki.saga.jp kapsi.fi karacol.su karaganda.su karasjohka.no karasjok.no karasuyama.tochigi.jp karatsu.saga.jp karelia.su kariwa.niigata.jp kariya.aichi.jp karlsoy.no karmoy.no karpacz.pl kartuzy.pl karuizawa.nagano.jp karumai.iwate.jp kasahara.gifu.jp kasai.hyogo.jp kasama.ibaraki.jp kasamatsu.gifu.jp kasaoka.okayama.jp kashiba.nara.jp kashihara.nara.jp kashima.ibaraki.jp kashima.saga.jp kashiwa.chiba.jp kashiwara.osaka.jp kashiwazaki.niigata.jp kasserver.com kasuga.fukuoka.jp kasuga.hyogo.jp kasugai.aichi.jp kasukabe.saitama.jp kasumigaura.ibaraki.jp kasuya.fukuoka.jp kaszuby.pl katagami.akita.jp katano.osaka.jp katashina.gunma.jp katori.chiba.jp katowice.pl katsuragi.nara.jp katsuragi.wakayama.jp katsushika.tokyo.jp katsuura.chiba.jp katsuyama.fukui.jp kautokeino.no kawaba.gunma.jp kawachinagano.osaka.jp kawagoe.mie.jp kawagoe.saitama.jp kawaguchi.saitama.jp kawahara.tottori.jp kawai.iwate.jp kawai.nara.jp kawaiishop.jp kawajima.saitama.jp kawakami.nagano.jp kawakami.nara.jp kawakita.ishikawa.jp kawamata.fukushima.jp kawaminami.miyazaki.jp kawanabe.kagoshima.jp kawanehon.shizuoka.jp kawanishi.hyogo.jp kawanishi.nara.jp kawanishi.yamagata.jp kawara.fukuoka.jp kawasaki.miyagi.jp kawatana.nagasaki.jp kawaue.gifu.jp kawazu.shizuoka.jp kayabe.hokkaido.jp kazimierz-dolny.pl kazo.saitama.jp kazuno.akita.jp kdns.fr keenetic.io keenetic.link keenetic.name keenetic.pro keisen.fukuoka.jp keliweb.cloud kembuchi.hokkaido.jp kep.tr kepno.pl ketrzyn.pl keymachine.de keyport.wa.us keyword-on.net kg.kr kgdrop.com kh.ua khakassia.su khanhhoa.vn kharkiv.ua kharkov.ua kherson.ua khmelnitskiy.ua khmelnytskyi.ua khplay.nl khsj.cn kibichuo.okayama.jp kicks-ass.net kicks-ass.org kiengiang.vn kiev.ua kiho.mie.jp kihoku.ehime.jp kijo.miyazaki.jp kikirara.jp kikonai.hokkaido.jp kikuchi.kumamoto.jp kikugawa.shizuoka.jp kill.jp kilo.jp kiloapps.ai kiloapps.io kimino.wakayama.jp kimitsu.chiba.jp kimobetsu.hokkaido.jp kin.okinawa.jp kinghost.net kingston.wa.us kinko.kagoshima.jp kinokawa.wakayama.jp kira.aichi.jp kirara.st kirkenes.no kirovograd.ua kiryu.gunma.jp kisarazu.chiba.jp kishiwada.osaka.jp kiso.nagano.jp kisofukushima.nagano.jp kisosaki.mie.jp kita.kyoto.jp kita.osaka.jp kita.tokyo.jp kitaaiki.nagano.jp kitaakita.akita.jp kitadaito.okinawa.jp kitagata.gifu.jp kitagata.saga.jp kitagawa.kochi.jp kitagawa.miyazaki.jp kitahata.saga.jp kitahiroshima.hokkaido.jp kitakami.iwate.jp kitakata.fukushima.jp kitakata.miyazaki.jp kitami.hokkaido.jp kitamoto.saitama.jp kitanakagusuku.okinawa.jp kitashiobara.fukushima.jp kitaura.miyazaki.jp kitayama.wakayama.jp kiwa.mie.jp kiwi.nz kiyama.saga.jp kiyokawa.kanagawa.jp kiyosato.hokkaido.jp kiyose.tokyo.jp kiyosu.aichi.jp kizu.kyoto.jp kk5.uk klabu.no kleap.io klepp.no kliv.site klodzko.pl km.ua kmpsp.gov.pl knowsitall.info knx-server.net kobayashi.miyazaki.jp kobierzyce.pl kochi.jp kochi.kochi.jp kodaira.tokyo.jp kofu.yamanashi.jp koga.fukuoka.jp koga.ibaraki.jp koganei.tokyo.jp koge.tottori.jp koka.shiga.jp kokonoe.oita.jp kokubunji.tokyo.jp kolobrzeg.pl komae.tokyo.jp komagane.nagano.jp komaki.aichi.jp komatsu.ishikawa.jp komatsushima.tokushima.jp komforb.se kommunalforbund.se kommune.no komono.mie.jp komoro.nagano.jp komvux.se konan.aichi.jp konan.shiga.jp kongsberg.no kongsvinger.no konin.pl konskowola.pl konsulat.gov.pl kontum.vn konyvelo.hu koobin.events koori.fukushima.jp kop.id kopervik.no koreacentral-01.azurewebsites.net koreasouth-01.azurewebsites.net koriyama.fukushima.jp koryo.nara.jp kosai.shizuoka.jp kosaka.akita.jp kosei.shiga.jp koshigaya.saitama.jp koshimizu.hokkaido.jp koshu.yamanashi.jp kosuge.yamanashi.jp kota.aichi.jp koto.shiga.jp koto.tokyo.jp kotohira.kagawa.jp kotoura.tottori.jp kouhoku.saga.jp kounosu.saitama.jp kouyama.kagoshima.jp kouzushima.tokyo.jp koya.wakayama.jp koza.wakayama.jp kozagawa.wakayama.jp kozaki.chiba.jp kozow.com kppsp.gov.pl kr-naver-dev.ncloudstorage.com kr-naver-dev.website.ncloudstorage.com kr-naver.ncloudstorage.com kr-naver.website.ncloudstorage.com kr-private.gov-ncloudstorage.com kr-private.ncloudstorage.com kr.eu.org kr.gov-ncloudstorage.com kr.it kr.ncloudstorage.com kr.object.fin-ncloudstorage.com kr.object.gov-ncloudstorage.com kr.object.ncloudstorage.com kr.object.ncpstorage.com kr.object.private.fin-ncloudstorage.com kr.object.private.gov-ncloudstorage.com kr.object.private.ncloudstorage.com kr.object.private.ncpstorage.com kr.objectstorage.ncloud.com kr.ua kr.website.ncloudstorage.com kraanghke.no kragero.no krakow.pl krasnik.pl krasnodar.su krellian.net kristiansand.no kristiansund.no krodsherad.no krokstadelva.no kropyvnytskyi.ua krs.object.gov-ncloudstorage.com krs.object.private.gov-ncloudstorage.com krym.ua ks.ua ks.us kuchinotsu.nagasaki.jp kudamatsu.yamaguchi.jp kudoyama.wakayama.jp kui.hiroshima.jp kuji.iwate.jp kuju.oita.jp kujukuri.chiba.jp kuki.saitama.jp kuleuven.cloud kumagaya.saitama.jp kumakogen.ehime.jp kumamoto.jp kumamoto.kumamoto.jp kumano.hiroshima.jp kumano.mie.jp kumatori.osaka.jp kumejima.okinawa.jp kumenan.okayama.jp kumiyama.kyoto.jp kunigami.okinawa.jp kunimi.fukushima.jp kunisaki.oita.jp kunitachi.tokyo.jp kunitomi.miyazaki.jp kunneppu.hokkaido.jp kunohe.iwate.jp kurashiki.okayama.jp kurate.fukuoka.jp kure.hiroshima.jp kurgan.su kuriyama.hokkaido.jp kurobe.toyama.jp kurogi.fukuoka.jp kuroishi.aomori.jp kuroiso.tochigi.jp kuromatsunai.hokkaido.jp kuron.jp kurotaki.nara.jp kurume.fukuoka.jp kusatsu.gunma.jp kusatsu.shiga.jp kushima.miyazaki.jp kushimoto.wakayama.jp kushiro.hokkaido.jp kustanai.ru kustanai.su kusu.oita.jp kutchan.hokkaido.jp kutno.pl kuwana.mie.jp kuzumaki.iwate.jp kv.ua kvafjord.no kvalsund.no kvam.no kvanangen.no kvinesdal.no kvinnherad.no kviteseid.no kvitsoy.no kwp.gov.pl kwpsp.gov.pl ky.us kyiv.ua kyonan.chiba.jp kyotamba.kyoto.jp kyotanabe.kyoto.jp kyotango.kyoto.jp kyoto.jp kyowa.akita.jp kyowa.hokkaido.jp kyuragi.saga.jp kz.ci l-o-g-i-n.de l.bg l.cd l.se la-spezia.it la.us la1-plenit.com laakesvuemie.no labeling.ap-northeast-1.sagemaker.aws labeling.ap-northeast-2.sagemaker.aws labeling.ap-south-1.sagemaker.aws labeling.ap-southeast-1.sagemaker.aws labeling.ap-southeast-2.sagemaker.aws labeling.ca-central-1.sagemaker.aws labeling.eu-central-1.sagemaker.aws labeling.eu-west-1.sagemaker.aws labeling.eu-west-2.sagemaker.aws labeling.us-east-1.sagemaker.aws labeling.us-east-2.sagemaker.aws labeling.us-west-2.sagemaker.aws ladesk.com lahppi.no laichau.vn lakas.hu lambda-url.af-south-1.on.aws lambda-url.ap-east-1.on.aws lambda-url.ap-northeast-1.on.aws lambda-url.ap-northeast-2.on.aws lambda-url.ap-northeast-3.on.aws lambda-url.ap-south-1.on.aws lambda-url.ap-southeast-1.on.aws lambda-url.ap-southeast-2.on.aws lambda-url.ap-southeast-3.on.aws lambda-url.ca-central-1.on.aws lambda-url.eu-central-1.on.aws lambda-url.eu-north-1.on.aws lambda-url.eu-south-1.on.aws lambda-url.eu-west-1.on.aws lambda-url.eu-west-2.on.aws lambda-url.eu-west-3.on.aws lambda-url.me-south-1.on.aws lambda-url.sa-east-1.on.aws lambda-url.us-east-1.on.aws lambda-url.us-east-2.on.aws lambda-url.us-west-1.on.aws lambda-url.us-west-2.on.aws lambforge.app lamdong.vn lanbib.se lancert.dev land-4-sale.us langevag.no langson.vn laocai.vn lapy.pl laquila.it laravel.cloud lardal.no larvik.no laspezia.it lat.ec latina.it lavagis.no lavangen.no law.pro law.za layerbase.tech laz.it lazio.it lb.ru-msk.k2.cloud lb.ru-spb.k2.cloud lc.it lcube-server.de le.it leadpages.co leangaviika.no leasing.aero lebesby.no lebork.pl lebtimnetz.de lecce.it lecco.it leczna.pl leg.br legnica.pl leikanger.no leilao.br leirfjord.no leirvik.no leitungsen.de leka.no leksvik.no lel.br lenug.su lenvik.no lerdal.no lesja.no levanger.no lezajsk.pl lg.biz.ng lg.jp lg.ua li.it liara.run lib.ak.us lib.al.us lib.ar.us lib.as.us lib.az.us lib.ca.us lib.co.us lib.ct.us lib.dc.us lib.ee lib.fl.us lib.ga.us lib.gu.us lib.hi.us lib.ia.us lib.id.us lib.il.us lib.in.us lib.ks.us lib.ky.us lib.la.us lib.ma.us lib.md.us lib.me.us lib.mi.us lib.mn.us lib.mo.us lib.mt.us lib.nc.us lib.ne.us lib.nh.us lib.nj.us lib.nm.us lib.nv.us lib.ny.us lib.oh.us lib.ok.us lib.or.us lib.pa.us lib.pr.us lib.ri.us lib.sc.us lib.sd.us lib.tn.us lib.tx.us lib.ut.us lib.va.us lib.vi.us lib.vt.us lib.wa.us lib.wi.us lib.wy.us libp2p.direct lier.no lierne.no lifedb.host lig.it liguria.it likes-pie.com likescandy.com lillehammer.no lillesand.no lima-city.at lima-city.ch lima-city.de lima-city.rocks lima.zone limanowa.pl lindas.no lindesnes.no linkyard-cloud.ch linkyard.cloud linkyhost.page littlestar.jp live-on.net live-website.com liveme.page livorno.it llc.ge ln.cn lo.it loabat.no loc.cc loca.lt localcert.net localhost.cc localplayer.dev localtonet.com lodi.it lodingen.no lodz.pl log.br loginline.app loginline.dev loginline.io loginline.services loginline.site loginto.me logistics.aero logoip.com logoip.de lohmus.me loisirs.bj loj.ec lolipop.io lolipopmc.jp lolitapunk.jp lom.it lom.no lombardia.it lombardy.it lomo.jp lomza.pl lon-1.paas.massivegrid.net lon-2.paas.massivegrid.net londrina.br longan.vn loppa.no lorenskog.no loseyourip.com loten.no louped.dev louped.page lovable.app lovable.run lovable.sh lovableproject.com lovepop.jp lovesick.jp lowicz.pl lp.dev lpages.co lpg.objectstorage.ch lpusercontent.com lt.eu.org lt.it lt.ua ltd.co.im ltd.cy ltd.gi ltd.hk ltd.lk ltd.ng ltd.ua ltd.uk lu.eu.org lu.it lubartow.pl lubin.pl lublin.pl lucania.it lucca.it lug.org.uk lugansk.ua lugs.org.uk luhansk.ua lukow.pl lumi.ing lund.no lunner.no luroy.no luster.no lutsk.ua luyani.app luyani.net lv.eu.org lv.ua lviv.ua lyngdal.no lyngen.no lynx.mythic-beasts.com m.bg m.se ma.gov.br ma.leg.br ma.us macapa.br maceio.br macerata.it machida.tokyo.jp madethis.site maebashi.gunma.jp mafelo.net magazine.aero magicpatterns.app magicpatternsapp.com maibara.shiga.jp mail-box.ne.jp mail.pl mailerpage.io main.jp maintenance.aero maizuru.kyoto.jp makinohara.shizuoka.jp makurazaki.kagoshima.jp malatvuopmi.no malaysiawest-01.azurewebsites.net malbork.pl malopolska.pl malselv.no malvik.no mamurogawa.yamagata.jp manaus.br mandal.no mangyshlak.su maniwa.okayama.jp manno.kagawa.jp mantova.it manus.space maori.nz map.fastly.net map.fastlylb.net mar.it marche.it marine.ru maringa.br marker.no marketplace.aero marnardal.no marugame.kagawa.jp marumori.miyagi.jp masaki.ehime.jp masfjorden.no mashike.hokkaido.jp mashiki.kumamoto.jp mashiko.tochigi.jp masoy.no massa-carrara.it massacarrara.it masuda.shimane.jp mat.br matera.it matlab.cloud matrix.jp matsubara.osaka.jp matsubushi.saitama.jp matsuda.kanagawa.jp matsudo.chiba.jp matsue.shimane.jp matsukawa.nagano.jp matsumae.hokkaido.jp matsumoto.kagoshima.jp matsumoto.nagano.jp matsuno.ehime.jp matsusaka.mie.jp matsushige.tokushima.jp matsushima.miyagi.jp matsuura.nagasaki.jp matsuyama.ehime.jp matsuzaki.shizuoka.jp matta-varjjat.no mayfirst.info mazeusercontent.co mazowsze.pl mazury.pl mb.ca mb.it mc.it mcdir.me mcdir.ru mcpre.ru md.us me-central-1.elasticbeanstalk.com me-south-1.elasticbeanstalk.com me.bw me.eg me.eu.org me.in me.it me.ke me.kr me.scot me.so me.ss me.tz me.uk me.us med.br med.ec med.ee med.ht med.ly med.om med.pa med.pl med.pro med.sa med.sd medecin.fr medecin.km media.aero media.hu media.pl media.strapiapp.com mediatech.by mediatech.dev medicina.bo medio-campidano.it mediocampidano.it medusajs.app medusajs.site meetsurge.page meguro.tokyo.jp mein-iserv.de meinforum.net meiwa.gunma.jp meiwa.mie.jp mel.cloudlets.com.au meland.no meldal.no melhus.no meloy.no members.linode.com memset.net meraker.no merka.space merseine.nu messerli.app messina.it messwithdns.com meteorapp.com meticulous-preview.app mex.com mexicocentral-01.azurewebsites.net mg.gov.br mg.leg.br mgdb.fr-par.scw.cloud mgdb.nl-ams.scw.cloud mgdb.pl-waw.scw.cloud mi.it mi.th mi.us miasa.nagano.jp miasta.pl mibu.tochigi.jp microlight.aero midori.chiba.jp midori.gunma.jp midsund.no midtre-gauldal.no mie.jp mielec.pl mielno.pl mifune.kumamoto.jp mihama.aichi.jp mihama.chiba.jp mihama.fukui.jp mihama.mie.jp mihama.wakayama.jp mihara.hiroshima.jp mihara.kochi.jp miharu.fukushima.jp miho.ibaraki.jp mikasa.hokkaido.jp mikawa.yamagata.jp miki.hyogo.jp mil.ac mil.ae mil.al mil.ar mil.az mil.ba mil.bd mil.bo mil.br mil.by mil.cl mil.cn mil.co mil.cy mil.do mil.ec mil.eg mil.fj mil.gh mil.gt mil.hn mil.id mil.in mil.io mil.iq mil.jo mil.kg mil.km mil.kr mil.kz mil.lv mil.mg mil.mv mil.my mil.mz mil.ng mil.ni mil.no mil.nz mil.pe mil.ph mil.pl mil.py mil.qa mil.ru mil.rw mil.sh mil.st mil.sy mil.tj mil.tm mil.to mil.tr mil.tt mil.tw mil.tz mil.ug mil.uy mil.vc mil.ve mil.ye mil.za mil.zm mil.zw milan.it milano.it mima.tokushima.jp mimata.miyazaki.jp mimoza.jp minakami.gunma.jp minamata.kumamoto.jp minami-alps.yamanashi.jp minami.fukuoka.jp minami.kyoto.jp minami.tokushima.jp minamiaiki.nagano.jp minamiashigara.kanagawa.jp minamiawaji.hyogo.jp minamiboso.chiba.jp minamidaito.okinawa.jp minamiechizen.fukui.jp minamifurano.hokkaido.jp minamiise.mie.jp minamiizu.shizuoka.jp minamimaki.nagano.jp minamiminowa.nagano.jp minamioguni.kumamoto.jp minamisanriku.miyagi.jp minamitane.kagoshima.jp minamiuonuma.niigata.jp minamiyamashiro.kyoto.jp minano.saitama.jp minato.osaka.jp minato.tokyo.jp mincom.tn mine.nu miniserver.com minisite.ms mino.gifu.jp minobu.yamanashi.jp minoh.osaka.jp minokamo.gifu.jp minowa.nagano.jp mints.ne.jp miovisionusercontent.com miren.app miren.systems misaki.okayama.jp misaki.osaka.jp misasa.tottori.jp misato.akita.jp misato.miyagi.jp misato.saitama.jp misato.shimane.jp misato.wakayama.jp misawa.aomori.jp misconfused.org mishima.fukushima.jp mishima.shizuoka.jp misugi.mie.jp mitaka.tokyo.jp mitake.gifu.jp mitane.akita.jp mito.ibaraki.jp mitou.yamaguchi.jp mitoyo.kagawa.jp mitsue.nara.jp mitsuke.niigata.jp mittwald.info mittwaldserver.info miura.kanagawa.jp miyada.nagano.jp miyagi.jp miyake.nara.jp miyako.fukuoka.jp miyako.iwate.jp miyakonojo.miyazaki.jp miyama.fukuoka.jp miyama.mie.jp miyashiro.saitama.jp miyawaka.fukuoka.jp miyazaki.jp miyazaki.miyazaki.jp miyazu.kyoto.jp miyoshi.aichi.jp miyoshi.hiroshima.jp miyoshi.saitama.jp miyoshi.tokushima.jp miyota.nagano.jp mizuho.tokyo.jp mizumaki.fukuoka.jp mizunami.gifu.jp mizusawa.iwate.jp mjondalen.no mk.eu.org mk.ua mkm.fan mktg.ec mlbfan.org mmafan.biz mmv.kr mn.it mn.us mo-i-rana.no mo-siemens.io mo.cn mo.it mo.us moareke.no mobara.chiba.jp mobi.gp mobi.ke mobi.ng mobi.tz mocha-sandbox.dev mocha.app mochausercontent.com mochizuki.nagano.jp mock.pstmn.io mod.gi modalen.no modelence.app modelling.aero modelscape.com modena.it mods.jp modum.no modx.dev moka.tochigi.jp mokuren.ne.jp mol.it molde.no molise.it mombetsu.hokkaido.jp mon.ec mond.jp money.bj mongolian.jp monza-brianza.it monza-e-della-brianza.it monza.it monzabrianza.it monzaebrianza.it monzaedellabrianza.it moo.jp moonscale.net mordovia.ru mordovia.su morena.br moriguchi.osaka.jp morimachi.shizuoka.jp morioka.iwate.jp moriya.ibaraki.jp moriyama.shiga.jp moriyoshi.akita.jp morotsuka.miyazaki.jp moroyama.saitama.jp moseushi.hokkaido.jp mosjoen.no moskenes.no moss.no motegi.tochigi.jp motobu.okinawa.jp motosu.gifu.jp motoyama.kochi.jp movimiento.bo mp.br mr.no mragowo.pl mrap.accesspoint.s3-global.amazonaws.com ms.fun ms.gov.br ms.it ms.kr ms.leg.br ms.show ms.us msk.ru msk.su mt.eu.org mt.gov.br mt.it mt.leg.br mt.us mugi.tokushima.jp muika.niigata.jp mukawa.hokkaido.jp muko.kyoto.jp munakata.fukuoka.jp muni.il muosat.no mup.gov.pl murakami.niigata.jp murata.miyagi.jp murayama.yamagata.jp murmansk.su muroran.hokkaido.jp muroto.kochi.jp mus.br mus.mi.us musashimurayama.tokyo.jp musashino.tokyo.jp museum.mv museum.no museum.om musica.ar musica.bo musician.io mutsu.aomori.jp mutsuzawa.chiba.jp mutual.ar mw.gov.pl mwcloudnonprod.com my-firewall.org my-gateway.de my-router.de my.at my.be my.canva.site my.canvasite.cn my.de my.eu.org my.id myactivedirectory.com myaddr.dev myaddr.io myaddr.tools myamaze.net myasustor.com mybox.company mybox.me mybox.page mycloudnas.com mydatto.com mydatto.net mydbserver.com myddns.rocks mydissent.net mydns.bz mydns.jp mydns.tw mydns.vc mydobiss.com mydoo.page myds.me myeffect.net myfast.host myfast.space myfirewall.org myforum.community myfritz.link myfritz.net myftp.biz myftp.org mygov.scot myhome-server.de myiphost.com myjino.ru mykolaiv.ua mymagic.page mymailer.com.tw mymediapc.net mynascloud.com myoko.niigata.jp myoxypages.com mypep.link mypets.ws myphotos.cc mypi.co mypsx.net myqnapcloud.cn myqnapcloud.com myradweb.net myrdbx.io mysecuritycamera.com mysecuritycamera.net mysecuritycamera.org myshopblocks.com myshopify.com mysoftr.app myspreadshop.at myspreadshop.be myspreadshop.ca myspreadshop.ch myspreadshop.co.uk myspreadshop.com myspreadshop.com.au myspreadshop.de myspreadshop.dk myspreadshop.es myspreadshop.fi myspreadshop.fr myspreadshop.ie myspreadshop.it myspreadshop.net myspreadshop.nl myspreadshop.no myspreadshop.pl myspreadshop.se mystrikingly.com mysynology.net mytabit.co.il mytabit.com mythex.app mytis.ru mytuleap.com myvnc.com mywire.org myxclade.com n.bg n.se na.it na4u.ru naamesjevuemie.no nabari.mie.jp nachikatsuura.wakayama.jp nagahama.shiga.jp nagai.yamagata.jp nagano.jp nagano.nagano.jp naganohara.gunma.jp nagaoka.niigata.jp nagaokakyo.kyoto.jp nagara.chiba.jp nagareyama.chiba.jp nagasaki.jp nagasaki.nagasaki.jp nagasu.kumamoto.jp nagato.yamaguchi.jp nagatoro.saitama.jp nagawa.nagano.jp nagi.okayama.jp nagiso.nagano.jp nago.okinawa.jp naha.okinawa.jp nahari.kochi.jp naie.hokkaido.jp naka.hiroshima.jp naka.ibaraki.jp nakadomari.aomori.jp nakagawa.fukuoka.jp nakagawa.hokkaido.jp nakagawa.nagano.jp nakagawa.tokushima.jp nakagusuku.okinawa.jp nakagyo.kyoto.jp nakai.kanagawa.jp nakama.fukuoka.jp nakamichi.yamanashi.jp nakamura.kochi.jp nakaniikawa.toyama.jp nakano.nagano.jp nakano.tokyo.jp nakanojo.gunma.jp nakanoto.ishikawa.jp nakasatsunai.hokkaido.jp nakatane.kagoshima.jp nakatombetsu.hokkaido.jp nakatsugawa.gifu.jp nakayama.yamagata.jp nakijin.okinawa.jp naklo.pl nalchik.ru nalchik.su namaste.jp namdalseid.no namdinh.vn name.az name.eg name.et name.fj name.hr name.mk name.mv name.my name.ng name.pm name.pr name.qa name.tj name.tr name.tt name.vn namegata.ibaraki.jp namegawa.saitama.jp namerikawa.toyama.jp namie.fukushima.jp namikata.ehime.jp namsos.no namsskogan.no nanae.hokkaido.jp nanao.ishikawa.jp nanbu.tottori.jp nanbu.yamanashi.jp nango.fukushima.jp nanjo.okinawa.jp nankoku.kochi.jp nanmoku.gunma.jp nannestad.no nanou.page nanporo.hokkaido.jp nantan.kyoto.jp nanto.toyama.jp nanyo.yamagata.jp naoshima.kagawa.jp naples.it napoli.it nara.jp nara.nara.jp narashino.chiba.jp narita.chiba.jp naroy.no narusawa.yamanashi.jp naruto.tokushima.jp narviika.no narvik.no nasu.tochigi.jp nasushiobara.tochigi.jp nat.cu nat.tn natal.br natori.miyagi.jp natural.bo naturbruksgymn.se naustdal.no navigation.aero navoi.su navuotna.no nayoro.hokkaido.jp nb.ca nc.tr nc.us nd.us ndjp.net ne.jp ne.ke ne.kr ne.tz ne.ug ne.us neat-url.com nedre-eiker.no needle.run nemuro.hokkaido.jp neolo.app nerdpol.ovh nerima.tokyo.jp nes.akershus.no nes.buskerud.no nesna.no nesodden.no nesoddtangen.no nesseby.no nesset.no net-freaks.com net.ac net.ae net.af net.ag net.ai net.al net.am net.ar net.au net.az net.ba net.bb net.bd net.bh net.bj net.bm net.bn net.bo net.br net.bs net.bt net.bw net.bz net.ci net.cm net.cn net.co net.cu net.cv net.cw net.cy net.dm net.do net.dz net.ec net.eg net.et net.eu.org net.fj net.fm net.ge net.gg net.gh net.gl net.gn net.gp net.gr net.gt net.gu net.gy net.hk net.hn net.ht net.id net.il net.im net.in net.io net.iq net.ir net.je net.jo net.kg net.kh net.ki net.kn net.kw net.ky net.kz net.la net.lb net.lc net.lk net.lr net.ls net.lv net.ly net.ma net.me net.mk net.ml net.mo net.ms net.mt net.mu net.mv net.mw net.mx net.my net.mz net.na net.nf net.ng net.ni net.nr net.nz net.om net.pa net.pe net.ph net.pk net.pl net.pn net.pr net.ps net.pt net.py net.qa net.ru net.rw net.sa net.sb net.sc net.sd net.sg net.sh net.sl net.so net.ss net.st net.sy net.th net.tj net.tm net.tn net.to net.tr net.tt net.tw net.ua net.uk net.uy net.uz net.vc net.ve net.vi net.vn net.vu net.ws net.ye net.za net.zm netgamers.jp netlib.re netlify.app news.hu newzealandnorth-01.azurewebsites.net neyagawa.osaka.jp nf.ca nflfan.org nfshost.com ng.eu.org nghean.vn ngo.lk ngo.ng ngo.ph ngo.us ngo.za ngrok-free.app ngrok-free.dev ngrok.app ngrok.dev ngrok.io ngrok.pizza ngrok.pro nh-serv.co.uk nh.us nhlfan.net nhs.uk nic.in nic.tj nic.za nichinan.miyazaki.jp nichinan.tottori.jp nieruchomosci.pl niigata.jp niigata.niigata.jp niihama.ehime.jp niikappu.hokkaido.jp niimi.okayama.jp niiza.saitama.jp nikaho.akita.jp niki.hokkaido.jp nikita.jp nikko.tochigi.jp nikolaev.ua nimsite.uk ninhbinh.vn ninhthuan.vn ninjaneer-sites.com ninohe.iwate.jp ninomiya.kanagawa.jp nippy.site nirasaki.yamanashi.jp nis.za nishi.fukuoka.jp nishi.osaka.jp nishiaizu.fukushima.jp nishiarita.saga.jp nishiawakura.okayama.jp nishiazai.shiga.jp nishigo.fukushima.jp nishihara.kumamoto.jp nishihara.okinawa.jp nishiizu.shizuoka.jp nishikata.tochigi.jp nishikatsura.yamanashi.jp nishikawa.yamagata.jp nishimera.miyazaki.jp nishinomiya.hyogo.jp nishinoomote.kagoshima.jp nishinoshima.shimane.jp nishio.aichi.jp nishiokoppe.hokkaido.jp nishitosa.kochi.jp nishiwaki.hyogo.jp nissedal.no nisshin.aichi.jp niteroi.br nittedal.no niyodogawa.kochi.jp nj.us njs.jelastic.vps-host.net nl-ams-1.baremetal.scw.cloud nl.ca nl.eu.org nl.no nl0.net nm.cn nm.us no-ip.biz no-ip.ca no-ip.co.uk no-ip.info no-ip.net no-ip.org no.eu.org no.it nobeoka.miyazaki.jp noboribetsu.hokkaido.jp nobushi.jp noda.chiba.jp noda.iwate.jp nodes.k8s.fr-par.scw.cloud nodes.k8s.nl-ams.scw.cloud nodes.k8s.pl-waw.scw.cloud nog.community nogata.fukuoka.jp nogi.tochigi.jp noheji.aomori.jp noho.st nohost.me noip.me noip.us nom.ag nom.co nom.es nom.fr nom.io nom.km nom.mg nom.nc nom.ni nom.pa nom.pe nom.pl nom.ro nom.tm nom.ve nom.za nombre.bo nome.cv nome.pt nomi.ishikawa.jp nonoichi.ishikawa.jp noop.app noor.jp nord-aurdal.no nord-fron.no nord-odal.no norddal.no nordeste-idc.saveincloud.net nordkapp.no nordre-land.no nordreisa.no nore-og-uvdal.no north-kazakhstan.su northcentralus-01.azurewebsites.net northcentralusstage-01.azurewebsites.net northeastus5-01.azurewebsites.net northeurope-01.azurewebsites.net norwayeast-01.azurewebsites.net norwaywest-01.azurewebsites.net nose.osaka.jp nosegawa.nara.jp noshiro.akita.jp not.br notaires.fr notaires.km notebook-fips.ca-central-1.sagemaker.aws notebook-fips.ca-west-1.sagemaker.aws notebook-fips.us-east-1.sagemaker.aws notebook-fips.us-east-2.sagemaker.aws notebook-fips.us-gov-east-1.sagemaker.aws notebook-fips.us-gov-west-1.sagemaker.aws notebook-fips.us-west-1.sagemaker.aws notebook-fips.us-west-2.sagemaker.aws notebook.af-south-1.sagemaker.aws notebook.ap-east-1.sagemaker.aws notebook.ap-northeast-1.sagemaker.aws notebook.ap-northeast-2.sagemaker.aws notebook.ap-northeast-3.sagemaker.aws notebook.ap-south-1.sagemaker.aws notebook.ap-south-2.sagemaker.aws notebook.ap-southeast-1.sagemaker.aws notebook.ap-southeast-2.sagemaker.aws notebook.ap-southeast-3.sagemaker.aws notebook.ap-southeast-4.sagemaker.aws notebook.ca-central-1.sagemaker.aws notebook.ca-west-1.sagemaker.aws notebook.cn-north-1.sagemaker.com.cn notebook.cn-northwest-1.sagemaker.com.cn notebook.eu-central-1.sagemaker.aws notebook.eu-central-2.sagemaker.aws notebook.eu-north-1.sagemaker.aws notebook.eu-south-1.sagemaker.aws notebook.eu-south-2.sagemaker.aws notebook.eu-west-1.sagemaker.aws notebook.eu-west-2.sagemaker.aws notebook.eu-west-3.sagemaker.aws notebook.il-central-1.sagemaker.aws notebook.me-central-1.sagemaker.aws notebook.me-south-1.sagemaker.aws notebook.sa-east-1.sagemaker.aws notebook.us-east-1.sagemaker.aws notebook.us-east-2.sagemaker.aws notebook.us-gov-east-1.sagemaker.aws notebook.us-gov-west-1.sagemaker.aws notebook.us-west-1.sagemaker.aws notebook.us-west-2.sagemaker.aws noticeable.news noticias.bo notion.site noto.ishikawa.jp notodden.no notogawa.shiga.jp notteroy.no nov.ru nov.su novara.it novecore.site now-dns.net now-dns.org now.sh nowaruda.pl nozawaonsen.nagano.jp ns.ca nsn.us nsupdate.info nsw.au nsw.edu.au nt.au nt.ca nt.edu.au nt.no nt.ro ntr.br ntr.ec nu.ca nu.it numata.gunma.jp numata.hokkaido.jp numazu.shizuoka.jp nuoro.it nv.us nx.cn nx.gw ny-1.paas.massivegrid.net ny-2.paas.massivegrid.net ny.us nyanta.jp nyat.app nyc.mn nysa.pl nyuzen.toyama.jp nz.basketball nz.eu.org o.bg o.se o0o0.jp o365.cloud.nospamproxy.com oamishirasato.chiba.jp oarai.ibaraki.jp obama.fukui.jp obama.nagasaki.jp obanazawa.yamagata.jp obihiro.hokkaido.jp obira.hokkaido.jp obj.ag objects.lp.dev objects.lpg.cloudscale.ch objects.rma.cloudscale.ch obninsk.su observablehq.cloud obu.aichi.jp obuse.nagano.jp ocelot.mythic-beasts.com ochi.kochi.jp od.ua odate.akita.jp odawara.kanagawa.jp odda.no odesa.ua odessa.ua odo.br odont.ec oe.yamagata.jp of.by of.je of.no off.ai office-on-the.net official.academy official.ec ofunato.iwate.jp og.ao og.it oga.akita.jp ogaki.gifu.jp ogano.saitama.jp ogasawara.tokyo.jp ogata.akita.jp ogawa.ibaraki.jp ogawa.nagano.jp ogawa.saitama.jp ogawara.miyagi.jp ogi.saga.jp ogimi.okinawa.jp ogliastra.it ogori.fukuoka.jp ogose.saitama.jp oguchi.aichi.jp oguni.kumamoto.jp oguni.yamagata.jp oh.us oharu.aichi.jp ohda.shimane.jp ohi.fukui.jp ohira.miyagi.jp ohira.tochigi.jp ohkura.yamagata.jp ohtawara.tochigi.jp oi.kanagawa.jp oia.gov.pl oirase.aomori.jp oirm.gov.pl oishida.yamagata.jp oiso.kanagawa.jp oita.jp oita.oita.jp oizumi.gunma.jp oji.nara.jp ojiya.niigata.jp ok.us okagaki.fukuoka.jp okawa.fukuoka.jp okawa.kochi.jp okaya.nagano.jp okayama.jp okayama.okayama.jp okazaki.aichi.jp oke.gov.pl okegawa.saitama.jp oketo.hokkaido.jp oki.fukuoka.jp okinawa.jp okinawa.okinawa.jp okinoshima.shimane.jp okoppe.hokkaido.jp oksnes.no okuizumo.shimane.jp okuma.fukushima.jp okutama.tokyo.jp ol.no olawa.pl olbia-tempio.it olbiatempio.it olecko.pl olkusz.pl olsztyn.pl olympia.wa.us omachi.nagano.jp omachi.saga.jp omaezaki.shizuoka.jp omasvuotna.no ome.tokyo.jp omg.lol omgs.page omi.nagano.jp omi.niigata.jp omigawa.chiba.jp omihachiman.shiga.jp omitama.ibaraki.jp omiya.saitama.jp omniwe.site omotego.fukushima.jp omura.nagasaki.jp omuta.fukuoka.jp on-aptible.com on-fleek.app on-forge.com on-the-web.tv on-vapor.com on-web.fr on.biz.ng on.ca on.expo.app on.spaceapp.dev on.staging.expo.app on.vn onagawa.miyagi.jp onakuru.app onamp.dev oncilla.mythic-beasts.com ondigitalocean.app one9x.app ong.br onga.fukuoka.jp onhercules.app onhomemade.com onid.ca oninferno.net onjuku.chiba.jp online-server.cloud online.ge online.th onmajoriso.com onna.okinawa.jp ono.fukui.jp ono.fukushima.jp ono.hyogo.jp onojo.fukuoka.jp onomichi.hiroshima.jp onporter.run onrender.com onstacks.site onthewifi.com onza.mythic-beasts.com ooguy.com ookuwa.nagano.jp oops.jp ooshika.nagano.jp oow.gov.pl opal.ne.jp opencloud.me opencraft.hosting opensocial.site opentunnel.xyz operaunite.com opik.net opoczno.pl opole.pl oppdal.no oppegard.no or.at or.bi or.ci or.cr or.id or.it or.jp or.ke or.kr or.mu or.th or.tz or.ug or.us ora.gunma.jp orangecloud.tn org.ac org.ae org.af org.ag org.ai org.al org.am org.ao org.ar org.au org.az org.ba org.bb org.bd org.bh org.bi org.bj org.bm org.bn org.bo org.br org.bs org.bt org.bw org.bz org.ci org.cn org.co org.cu org.cv org.cw org.cy org.dm org.do org.dz org.ec org.ee org.eg org.es org.et org.fj org.fm org.ge org.gg org.gh org.gi org.gl org.gn org.gp org.gr org.gt org.gu org.gy org.hk org.hn org.ht org.hu org.il org.im org.in org.io org.iq org.ir org.je org.jo org.kg org.kh org.ki org.km org.kn org.kp org.kw org.ky org.kz org.la org.lb org.lc org.lk org.lr org.ls org.lv org.ly org.ma org.me org.mg org.mk org.ml org.mn org.mo org.ms org.mt org.mu org.mv org.mw org.mx org.my org.mz org.na org.ng org.ni org.nr org.nz org.om org.pa org.pe org.pf org.ph org.pk org.pl org.pn org.pr org.ps org.pt org.py org.qa org.ro org.rs org.ru org.rw org.sa org.sb org.sc org.scot org.sd org.se org.sg org.sh org.sk org.sl org.sn org.so org.ss org.st org.sv org.sy org.sz org.tj org.tm org.tn org.to org.tr org.tt org.tw org.ua org.ug org.uk org.uy org.uz org.vc org.ve org.vi org.vn org.vu org.ws org.ye org.yt org.za org.zm org.zw oristano.it orkanger.no orkdal.no orland.no orsites.com orskog.no orsta.no orx.biz os.hedmark.no os.hordaland.no osaka.jp osakasayama.osaka.jp osaki.miyagi.jp osakikamijima.hiroshima.jp osasco.br oschr.gov.pl osen.no oseto.nagasaki.jp oshima.tokyo.jp oshima.yamaguchi.jp oshino.yamanashi.jp oshu.iwate.jp oslo.no osoyro.no osteroy.no ostre-toten.no ostroda.pl ostroleka.pl ostrowiec.pl ostrowwlkp.pl ot.it ota.gunma.jp ota.tokyo.jp otake.hiroshima.jp otaki.chiba.jp otaki.nagano.jp otaki.saitama.jp otama.fukushima.jp otari.nagano.jp otaru.hokkaido.jp ote.bj other.nf oto.fukuoka.jp otobe.hokkaido.jp otofuke.hokkaido.jp otoineppu.hokkaido.jp otoyo.kochi.jp otsu.shiga.jp otsuchi.iwate.jp otsuki.kochi.jp otsuki.yamanashi.jp ouchi.saga.jp ouda.nara.jp oum.gov.pl oumu.hokkaido.jp outsystemscloud.com overhalla.no ovre-eiker.no owani.aomori.jp owariasahi.aichi.jp own.pm ownip.net ownprovider.com ox.rs oxa.cloud oy.lc oyabe.toyama.jp oyama.tochigi.jp oyamazaki.kyoto.jp oyer.no oygarden.no oyodo.nara.jp oystre-slidre.no oz.au ozora.hokkaido.jp ozu.ehime.jp ozu.kumamoto.jp p.bg p.se p.tawk.email p.tawkto.email pa.gov.br pa.gov.pl pa.it pa.leg.br pa.us paas.beebyte.io paas.hosted-by-previder.com paas.massivegrid.com pabianice.pl padova.it padua.it pagelemon.dev pages-research.it.hs-heilbronn.de pages.dev pages.gay pages.it.hs-heilbronn.de pages.torproject.net pages.wiardweb.com pagespeedmobilizer.com palermo.it palmas.br panel.dev panel.gg pantheonsite.io parachuting.aero paragliding.aero parallel.jp parasite.jp parliament.nz parma.it paroch.k12.ma.us parti.se passenger-association.aero path.build patria.bo pavia.it payload.dev paynow.cx pb.ao pb.gov.br pb.leg.br pc.it pc.pl pd.it pdaspace.cz pdns.page pe.ca pe.gov.br pe.it pe.kr pe.leg.br pecori.jp peewee.jp penne.jp penza.su pepper.jp per.jo per.la per.nf perma.jp perso.ht perso.tn perugia.it pesaro-urbino.it pesarourbino.it pescara.it pg.in pg.it pgafan.net pgfog.com pgw.jp pharmacien.fr pharmaciens.km phd.jo phronsandbox.com phronusercontent.com phutho.vn phuyen.vn phx.enscaled.us pi.gov.br pi.it pi.leg.br piacenza.it piebox.site piedmont.it piemonte.it pigboat.jp pila.pl pilot.aero pimienta.org pinb.gov.pl pinoko.jp pippu.hokkaido.jp pisa.it pistoia.it pisz.pl pivohosting.com piw.gov.pl pixolino.com pl.eu.org pl.ua platter-app.dev playcode.site playit.plus playstation-cloud.com plc.co.im plc.ly plc.ng plc.uk plesk.page pleskns.com pley.games plo.ps plock.pl plurabase.app plurinacional.bo pmn.it pn.it po.gov.pl po.it poa.br podhale.pl podlasie.pl podzone.net podzone.org poehali.ws point2this.com pointto.us poivron.org pokrovsk.su pol.dz pol.ht pol.tr polandcentral-01.azurewebsites.net police.uk politica.bo polkowice.pl poltava.ua polyspace.com pomorskie.pl pomorze.pl poniatowa.pl ponpes.id pordenone.it porsanger.no porsangu.no porsgrunn.no port-angeles.wa.us port-ludlow.wa.us port-orchard.wa.us port-townsend.wa.us port.fr post.in postman-echo.com potager.org potenza.it poulsbo.wa.us powiat.pl poznan.pl pp.az pp.ru pp.se pp.ua ppg.br pplx.app pr.gov.br pr.gov.pl pr.it pr.leg.br pr.ml pr.us prato.it prd.fr prd.km prd.mg prequalifyme.today press.aero press.cy press.ma press.se presse.km presse.ml preview.csb.app preview.emergentagent.com preview.site preview.vekrunapp.com preview.xmit.co previewship.net prg1-zerops.zone pri.ee pride.moe primetel.cloud principe.st priv.at priv.hu priv.instances.scw.cloud priv.me priv.no priv.pl privatizehealthinsurance.net pro.az pro.br pro.cy pro.ec pro.fj pro.ht pro.in pro.mv pro.om pro.pr pro.tt pro.typeform.com pro.vn prochowice.pl prod.enter.pro prod.page production.aero production.weweb.app prof.ec prof.pr profesional.bo project.space pruszkow.pl prvcy.page prvw.eu przeworsk.pl psc.br psi.br psic.ec psiq.ec psp.gov.pl psse.gov.pl pstmn.io pt.eu.org pt.it pu.it pub.atoms.world pub.ec pub.instances.scw.cloud pub.sa publ.cv publ.pt public-inquiry.uk pubtls.org pueblo.bo pug.it puglia.it pulawy.pl punyu.jp pup.gov.pl pupu.jp pussycat.jp puter.app puter.site puter.work pv.it pvf.cc pvh.br pvt.ge pvt.k12.ma.us pya.jp pyatigorsk.ru pymaia.app pymnt.uk pythonanywhere.com pz.it q.bg qa2.com qatarcentral-01.azurewebsites.net qbuser.com qc.ca qcx.io qh.cn qld.au qld.edu.au qld.gov.au qoto.io qsl.br qualifioapp.com quangbinh.vn quangnam.vn quangngai.vn quangninh.vn quangtri.vn quicksytes.com quizzes.cx qzz.io r.bg r.cdn77.net r.se r2.dev ra.it rackmaze.com rackmaze.net rade.no radio.am radio.br radio.fm radom.pl radoy.no raffleentry.org.uk rag-cloud-ch.hosteur.com rag-cloud.hosteur.com ragusa.it rahkkeravju.no raholt.no raindrop.jp raisa.no rakkestad.no ralingen.no rana.no randaberg.no rankoshi.hokkaido.jp ranzan.saitama.jp rar.ve ras.ru rauma.no ravendb.cloud ravendb.community ravendb.run ravenna.it ravpage.co.il rawa-maz.pl rc.it rdb.fr-par.scw.cloud rdb.nl-ams.scw.cloud rdb.pl-waw.scw.cloud rdy.jp re.it re.kr re.no read-books.org readmyblog.org readthedocs-hosted.com readthedocs.io readymade.jp realestate.pl realm.cz realtime.supabase.co rebun.hokkaido.jp rec.br rec.nf rec.ro rec.ve recht.pro recife.br recreation.aero red.sv redirectme.net redmond.wa.us reg.dk reggio-calabria.it reggio-emilia.it reggiocalabria.it reggioemilia.it reklam.hu rel.ht rel.pl relay.evervault.app relay.evervault.dev reliantlabs.dev reliantpreview.dev relumesite.ai remotewd.com rendalen.no rennebu.no rennesoy.no renton.wa.us rep.br rep.kp repbody.aero repl.co repl.run replit.app res.aero res.in research.aero researched.cx reservd.com reservd.dev.thingdust.io reservd.disrec.thingdust.io reservd.testing.thingdust.io reserve-online.net resindevice.io resolve.bar restaurant.bj resto.bj retool.app revista.bo rg.it rgr.jp rhcloud.com ri.it ri.us ribeirao.br ric.jelastic.vps-host.net rice-labs.com rieti.it rifu.miyagi.jp rigaway.app riik.ee rikubetsu.hokkaido.jp rikuzentakata.iwate.jp rimini.it rindal.no ringebu.no ringerike.no ringsaker.no rio.br rio.ec riobranco.br riopreto.br rishiri.hokkaido.jp rishirifuji.hokkaido.jp risor.no rissa.no ritto.shiga.jp rivne.ua rj.gov.br rj.leg.br rl.no rm.it rma.objectstorage.ch rn.gov.br rn.it rn.leg.br ro.eu.org ro.gov.br ro.it ro.leg.br roan.no rocketpreview.app rocky.page rodoy.no rokunohe.aomori.jp rollag.no roma.it rome.it romsa.no romskog.no roros.no rost.no rotorcraft.aero routingthecloud.com routingthecloud.net routingthecloud.org rovigo.it rovno.ua roxa.org royal-commission.uk royken.no royrvik.no rr.gov.br rr.leg.br rrpp.ec rs.ba rs.gov.br rs.leg.br rs.webaccel.jp rsc.cdn77.org rsc.contentproxy9.cz rt.ht ru.com ru.eu.org ru.net rub.de ruhr-uni-bochum.de rulez.jp runable.site runable.tech runcontainers.dev runkeg.dev runs.onstackit.cloud ruovat.no rv.ua rwx.run rybnik.pl ryd.wafaicloud.com rygge.no ryokami.saitama.jp ryugasaki.ibaraki.jp ryuoh.shiga.jp rzeszow.pl rzgw.gov.pl s.bg s.se s3-1.amazonaws.com s3-accesspoint-fips.ca-central-1.amazonaws.com s3-accesspoint-fips.ca-west-1.amazonaws.com s3-accesspoint-fips.dualstack.ca-central-1.amazonaws.com s3-accesspoint-fips.dualstack.ca-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-east-1.amazonaws.com s3-accesspoint-fips.dualstack.us-east-2.amazonaws.com s3-accesspoint-fips.dualstack.us-gov-east-1.amazonaws.com s3-accesspoint-fips.dualstack.us-gov-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-west-2.amazonaws.com s3-accesspoint-fips.us-east-1.amazonaws.com s3-accesspoint-fips.us-east-2.amazonaws.com s3-accesspoint-fips.us-gov-east-1.amazonaws.com s3-accesspoint-fips.us-gov-west-1.amazonaws.com s3-accesspoint-fips.us-west-1.amazonaws.com s3-accesspoint-fips.us-west-2.amazonaws.com s3-accesspoint.af-south-1.amazonaws.com s3-accesspoint.ap-east-1.amazonaws.com s3-accesspoint.ap-northeast-1.amazonaws.com s3-accesspoint.ap-northeast-2.amazonaws.com s3-accesspoint.ap-northeast-3.amazonaws.com s3-accesspoint.ap-south-1.amazonaws.com s3-accesspoint.ap-south-2.amazonaws.com s3-accesspoint.ap-southeast-1.amazonaws.com s3-accesspoint.ap-southeast-2.amazonaws.com s3-accesspoint.ap-southeast-3.amazonaws.com s3-accesspoint.ap-southeast-4.amazonaws.com s3-accesspoint.ap-southeast-5.amazonaws.com s3-accesspoint.ca-central-1.amazonaws.com s3-accesspoint.ca-west-1.amazonaws.com s3-accesspoint.cn-north-1.amazonaws.com.cn s3-accesspoint.cn-northwest-1.amazonaws.com.cn s3-accesspoint.dualstack.af-south-1.amazonaws.com s3-accesspoint.dualstack.ap-east-1.amazonaws.com s3-accesspoint.dualstack.ap-northeast-1.amazonaws.com s3-accesspoint.dualstack.ap-northeast-2.amazonaws.com s3-accesspoint.dualstack.ap-northeast-3.amazonaws.com s3-accesspoint.dualstack.ap-south-1.amazonaws.com s3-accesspoint.dualstack.ap-south-2.amazonaws.com s3-accesspoint.dualstack.ap-southeast-1.amazonaws.com s3-accesspoint.dualstack.ap-southeast-2.amazonaws.com s3-accesspoint.dualstack.ap-southeast-3.amazonaws.com s3-accesspoint.dualstack.ap-southeast-4.amazonaws.com s3-accesspoint.dualstack.ap-southeast-5.amazonaws.com s3-accesspoint.dualstack.ca-central-1.amazonaws.com s3-accesspoint.dualstack.ca-west-1.amazonaws.com s3-accesspoint.dualstack.cn-north-1.amazonaws.com.cn s3-accesspoint.dualstack.cn-northwest-1.amazonaws.com.cn s3-accesspoint.dualstack.eu-central-1.amazonaws.com s3-accesspoint.dualstack.eu-central-2.amazonaws.com s3-accesspoint.dualstack.eu-north-1.amazonaws.com s3-accesspoint.dualstack.eu-south-1.amazonaws.com s3-accesspoint.dualstack.eu-south-2.amazonaws.com s3-accesspoint.dualstack.eu-west-1.amazonaws.com s3-accesspoint.dualstack.eu-west-2.amazonaws.com s3-accesspoint.dualstack.eu-west-3.amazonaws.com s3-accesspoint.dualstack.il-central-1.amazonaws.com s3-accesspoint.dualstack.me-central-1.amazonaws.com s3-accesspoint.dualstack.me-south-1.amazonaws.com s3-accesspoint.dualstack.sa-east-1.amazonaws.com s3-accesspoint.dualstack.us-east-1.amazonaws.com s3-accesspoint.dualstack.us-east-2.amazonaws.com s3-accesspoint.dualstack.us-gov-east-1.amazonaws.com s3-accesspoint.dualstack.us-gov-west-1.amazonaws.com s3-accesspoint.dualstack.us-west-1.amazonaws.com s3-accesspoint.dualstack.us-west-2.amazonaws.com s3-accesspoint.eu-central-1.amazonaws.com s3-accesspoint.eu-central-2.amazonaws.com s3-accesspoint.eu-north-1.amazonaws.com s3-accesspoint.eu-south-1.amazonaws.com s3-accesspoint.eu-south-2.amazonaws.com s3-accesspoint.eu-west-1.amazonaws.com s3-accesspoint.eu-west-2.amazonaws.com s3-accesspoint.eu-west-3.amazonaws.com s3-accesspoint.il-central-1.amazonaws.com s3-accesspoint.me-central-1.amazonaws.com s3-accesspoint.me-south-1.amazonaws.com s3-accesspoint.sa-east-1.amazonaws.com s3-accesspoint.us-east-1.amazonaws.com s3-accesspoint.us-east-2.amazonaws.com s3-accesspoint.us-gov-east-1.amazonaws.com s3-accesspoint.us-gov-west-1.amazonaws.com s3-accesspoint.us-west-1.amazonaws.com s3-accesspoint.us-west-2.amazonaws.com s3-ap-east-1.amazonaws.com s3-ap-northeast-1.amazonaws.com s3-ap-northeast-2.amazonaws.com s3-ap-northeast-3.amazonaws.com s3-ap-south-1.amazonaws.com s3-ap-southeast-1.amazonaws.com s3-ap-southeast-2.amazonaws.com s3-ca-central-1.amazonaws.com s3-deprecated.ap-southeast-5.amazonaws.com s3-deprecated.cn-north-1.amazonaws.com.cn s3-deprecated.eu-west-1.amazonaws.com s3-deprecated.us-east-1.amazonaws.com s3-deprecated.us-east-2.amazonaws.com s3-deprecated.us-west-2.amazonaws.com s3-eu-central-1.amazonaws.com s3-eu-north-1.amazonaws.com s3-eu-west-1.amazonaws.com s3-eu-west-2.amazonaws.com s3-eu-west-3.amazonaws.com s3-external-1.amazonaws.com s3-fips-us-gov-east-1.amazonaws.com s3-fips-us-gov-west-1.amazonaws.com s3-fips.ca-central-1.amazonaws.com s3-fips.ca-west-1.amazonaws.com s3-fips.dualstack.ca-central-1.amazonaws.com s3-fips.dualstack.ca-west-1.amazonaws.com s3-fips.dualstack.us-east-1.amazonaws.com s3-fips.dualstack.us-east-2.amazonaws.com s3-fips.dualstack.us-gov-east-1.amazonaws.com s3-fips.dualstack.us-gov-west-1.amazonaws.com s3-fips.dualstack.us-west-1.amazonaws.com s3-fips.dualstack.us-west-2.amazonaws.com s3-fips.us-east-1.amazonaws.com s3-fips.us-east-2.amazonaws.com s3-fips.us-gov-east-1.amazonaws.com s3-fips.us-gov-west-1.amazonaws.com s3-fips.us-west-1.amazonaws.com s3-fips.us-west-2.amazonaws.com s3-me-south-1.amazonaws.com s3-object-lambda.af-south-1.amazonaws.com s3-object-lambda.ap-east-1.amazonaws.com s3-object-lambda.ap-northeast-1.amazonaws.com s3-object-lambda.ap-northeast-2.amazonaws.com s3-object-lambda.ap-northeast-3.amazonaws.com s3-object-lambda.ap-south-1.amazonaws.com s3-object-lambda.ap-south-2.amazonaws.com s3-object-lambda.ap-southeast-1.amazonaws.com s3-object-lambda.ap-southeast-2.amazonaws.com s3-object-lambda.ap-southeast-3.amazonaws.com s3-object-lambda.ap-southeast-4.amazonaws.com s3-object-lambda.ap-southeast-5.amazonaws.com s3-object-lambda.ca-central-1.amazonaws.com s3-object-lambda.ca-west-1.amazonaws.com s3-object-lambda.cn-north-1.amazonaws.com.cn s3-object-lambda.cn-northwest-1.amazonaws.com.cn s3-object-lambda.eu-central-1.amazonaws.com s3-object-lambda.eu-central-2.amazonaws.com s3-object-lambda.eu-north-1.amazonaws.com s3-object-lambda.eu-south-1.amazonaws.com s3-object-lambda.eu-south-2.amazonaws.com s3-object-lambda.eu-west-1.amazonaws.com s3-object-lambda.eu-west-2.amazonaws.com s3-object-lambda.eu-west-3.amazonaws.com s3-object-lambda.il-central-1.amazonaws.com s3-object-lambda.me-central-1.amazonaws.com s3-object-lambda.me-south-1.amazonaws.com s3-object-lambda.sa-east-1.amazonaws.com s3-object-lambda.us-east-1.amazonaws.com s3-object-lambda.us-east-2.amazonaws.com s3-object-lambda.us-gov-east-1.amazonaws.com s3-object-lambda.us-gov-west-1.amazonaws.com s3-object-lambda.us-west-1.amazonaws.com s3-object-lambda.us-west-2.amazonaws.com s3-sa-east-1.amazonaws.com s3-us-east-2.amazonaws.com s3-us-gov-east-1.amazonaws.com s3-us-gov-west-1.amazonaws.com s3-us-west-1.amazonaws.com s3-us-west-2.amazonaws.com s3-website-ap-northeast-1.amazonaws.com s3-website-ap-southeast-1.amazonaws.com s3-website-ap-southeast-2.amazonaws.com s3-website-eu-west-1.amazonaws.com s3-website-jp.object.ncpstorage.com s3-website-sa-east-1.amazonaws.com s3-website-us-east-1.amazonaws.com s3-website-us-gov-west-1.amazonaws.com s3-website-us-west-1.amazonaws.com s3-website-us-west-2.amazonaws.com s3-website.af-south-1.amazonaws.com s3-website.ap-east-1.amazonaws.com s3-website.ap-northeast-1.amazonaws.com s3-website.ap-northeast-2.amazonaws.com s3-website.ap-northeast-3.amazonaws.com s3-website.ap-south-1.amazonaws.com s3-website.ap-south-2.amazonaws.com s3-website.ap-southeast-1.amazonaws.com s3-website.ap-southeast-2.amazonaws.com s3-website.ap-southeast-3.amazonaws.com s3-website.ap-southeast-4.amazonaws.com s3-website.ap-southeast-5.amazonaws.com s3-website.ca-central-1.amazonaws.com s3-website.ca-west-1.amazonaws.com s3-website.cn-north-1.amazonaws.com.cn s3-website.cn-northwest-1.amazonaws.com.cn s3-website.de.object.ncloudstorage.com s3-website.dualstack.af-south-1.amazonaws.com s3-website.dualstack.ap-northeast-1.amazonaws.com s3-website.dualstack.ap-northeast-2.amazonaws.com s3-website.dualstack.ap-northeast-3.amazonaws.com s3-website.dualstack.ap-south-1.amazonaws.com s3-website.dualstack.ap-south-2.amazonaws.com s3-website.dualstack.ap-southeast-1.amazonaws.com s3-website.dualstack.ap-southeast-2.amazonaws.com s3-website.dualstack.ap-southeast-3.amazonaws.com s3-website.dualstack.ap-southeast-4.amazonaws.com s3-website.dualstack.ap-southeast-5.amazonaws.com s3-website.dualstack.ca-central-1.amazonaws.com s3-website.dualstack.ca-west-1.amazonaws.com s3-website.dualstack.cn-north-1.amazonaws.com.cn s3-website.dualstack.eu-central-1.amazonaws.com s3-website.dualstack.eu-central-2.amazonaws.com s3-website.dualstack.eu-south-1.amazonaws.com s3-website.dualstack.eu-south-2.amazonaws.com s3-website.dualstack.eu-west-1.amazonaws.com s3-website.dualstack.eu-west-3.amazonaws.com s3-website.dualstack.il-central-1.amazonaws.com s3-website.dualstack.me-central-1.amazonaws.com s3-website.dualstack.sa-east-1.amazonaws.com s3-website.dualstack.us-east-1.amazonaws.com s3-website.dualstack.us-east-2.amazonaws.com s3-website.dualstack.us-gov-east-1.amazonaws.com s3-website.dualstack.us-gov-west-1.amazonaws.com s3-website.dualstack.us-west-1.amazonaws.com s3-website.dualstack.us-west-2.amazonaws.com s3-website.eu-central-1.amazonaws.com s3-website.eu-central-2.amazonaws.com s3-website.eu-north-1.amazonaws.com s3-website.eu-south-1.amazonaws.com s3-website.eu-south-2.amazonaws.com s3-website.eu-west-1.amazonaws.com s3-website.eu-west-2.amazonaws.com s3-website.eu-west-3.amazonaws.com s3-website.fr-par.scw.cloud s3-website.il-central-1.amazonaws.com s3-website.kr.object.fin-ncloudstorage.com s3-website.kr.object.gov-ncloudstorage.com s3-website.kr.object.ncloudstorage.com s3-website.krs.object.gov-ncloudstorage.com s3-website.me-central-1.amazonaws.com s3-website.me-south-1.amazonaws.com s3-website.nl-ams.scw.cloud s3-website.pl-waw.scw.cloud s3-website.sa-east-1.amazonaws.com s3-website.sg.object.ncloudstorage.com s3-website.us-east-1.amazonaws.com s3-website.us-east-2.amazonaws.com s3-website.us-gov-east-1.amazonaws.com s3-website.us-gov-west-1.amazonaws.com s3-website.us-west-1.amazonaws.com s3-website.us-west-2.amazonaws.com s3-website.us.object.ncloudstorage.com s3.af-south-1.amazonaws.com s3.amazonaws.com s3.ap-east-1.amazonaws.com s3.ap-northeast-1.amazonaws.com s3.ap-northeast-2.amazonaws.com s3.ap-northeast-3.amazonaws.com s3.ap-south-1.amazonaws.com s3.ap-south-2.amazonaws.com s3.ap-southeast-1.amazonaws.com s3.ap-southeast-2.amazonaws.com s3.ap-southeast-3.amazonaws.com s3.ap-southeast-4.amazonaws.com s3.ap-southeast-5.amazonaws.com s3.ca-central-1.amazonaws.com s3.ca-west-1.amazonaws.com s3.cn-north-1.amazonaws.com.cn s3.cn-northwest-1.amazonaws.com.cn s3.dualstack.af-south-1.amazonaws.com s3.dualstack.ap-east-1.amazonaws.com s3.dualstack.ap-northeast-1.amazonaws.com s3.dualstack.ap-northeast-2.amazonaws.com s3.dualstack.ap-northeast-3.amazonaws.com s3.dualstack.ap-south-1.amazonaws.com s3.dualstack.ap-south-2.amazonaws.com s3.dualstack.ap-southeast-1.amazonaws.com s3.dualstack.ap-southeast-2.amazonaws.com s3.dualstack.ap-southeast-3.amazonaws.com s3.dualstack.ap-southeast-4.amazonaws.com s3.dualstack.ap-southeast-5.amazonaws.com s3.dualstack.ca-central-1.amazonaws.com s3.dualstack.ca-west-1.amazonaws.com s3.dualstack.cn-north-1.amazonaws.com.cn s3.dualstack.cn-northwest-1.amazonaws.com.cn s3.dualstack.eu-central-1.amazonaws.com s3.dualstack.eu-central-2.amazonaws.com s3.dualstack.eu-north-1.amazonaws.com s3.dualstack.eu-south-1.amazonaws.com s3.dualstack.eu-south-2.amazonaws.com s3.dualstack.eu-west-1.amazonaws.com s3.dualstack.eu-west-2.amazonaws.com s3.dualstack.eu-west-3.amazonaws.com s3.dualstack.il-central-1.amazonaws.com s3.dualstack.me-central-1.amazonaws.com s3.dualstack.me-south-1.amazonaws.com s3.dualstack.sa-east-1.amazonaws.com s3.dualstack.us-east-1.amazonaws.com s3.dualstack.us-east-2.amazonaws.com s3.dualstack.us-gov-east-1.amazonaws.com s3.dualstack.us-gov-west-1.amazonaws.com s3.dualstack.us-west-1.amazonaws.com s3.dualstack.us-west-2.amazonaws.com s3.eu-central-1.amazonaws.com s3.eu-central-2.amazonaws.com s3.eu-north-1.amazonaws.com s3.eu-south-1.amazonaws.com s3.eu-south-2.amazonaws.com s3.eu-west-1.amazonaws.com s3.eu-west-2.amazonaws.com s3.eu-west-3.amazonaws.com s3.fr-par.scw.cloud s3.il-central-1.amazonaws.com s3.isk01.sakurastorage.jp s3.isk02.sakurastorage.jp s3.k2.cloud s3.me-central-1.amazonaws.com s3.me-south-1.amazonaws.com s3.nl-ams.scw.cloud s3.pl-waw.scw.cloud s3.ru-msk.k2.cloud s3.ru-spb.k2.cloud s3.sa-east-1.amazonaws.com s3.teckids.org s3.us-east-1.amazonaws.com s3.us-east-2.amazonaws.com s3.us-gov-east-1.amazonaws.com s3.us-gov-west-1.amazonaws.com s3.us-west-1.amazonaws.com s3.us-west-2.amazonaws.com sa-east-1.elasticbeanstalk.com sa.au sa.com sa.cr sa.edu.au sa.gov.au sa.gov.pl sa.it sa.ngrok.io sabae.fukui.jp sadist.jp sado.niigata.jp safety.aero saga.jp saga.saga.jp sagae.yamagata.jp sagamihara.kanagawa.jp saigawa.fukuoka.jp saijo.ehime.jp saikai.nagasaki.jp saiki.oita.jp sail.box saitama.jp saitama.saitama.jp saito.miyazaki.jp saka.hiroshima.jp sakado.saitama.jp sakae.chiba.jp sakae.nagano.jp sakahogi.gifu.jp sakai.fukui.jp sakai.ibaraki.jp sakai.osaka.jp sakaiminato.tottori.jp sakaki.nagano.jp sakata.yamagata.jp sakawa.kochi.jp sakegawa.yamagata.jp saku.nagano.jp sakuho.nagano.jp sakura.chiba.jp sakura.ne.jp sakura.tochigi.jp sakura.tv sakuragawa.ibaraki.jp sakurai.nara.jp sakuratan.com sakuraweb.com sakyo.kyoto.jp sal.ec salangen.no salat.no salerno.it saloon.jp saltdal.no salud.bo salvador.br same-app.com same-preview.com samegawa.fukushima.jp samnanger.no sampa.br samukawa.kanagawa.jp sanagochi.tokushima.jp sanda.hyogo.jp sandbox.deno.net sandbox.modelence.app sandcats.io sande.more-og-romsdal.no sande.vestfold.no sande.xn--mre-og-romsdal-qqb.no sandefjord.no sandnes.no sandnessjoen.no sandoy.no sango.nara.jp sanity.run sanity.studio sanjo.niigata.jp sannan.hyogo.jp sannohe.aomori.jp sano.tochigi.jp sanok.pl santamaria.br santoandre.br sanuki.kagawa.jp saobernardo.br saogonca.br saotome.st sar.it sardegna.it sardinia.it saroma.hokkaido.jp sarpsborg.no sarufutsu.hokkaido.jp sasaguri.fukuoka.jp sasayama.hyogo.jp sasebo.nagasaki.jp sassari.it satosho.okayama.jp satsumasendai.kagoshima.jp satte.saitama.jp sauda.no sauherad.no sav.case saves-the-whales.com savona.it sayama.osaka.jp sayama.saitama.jp sayo.hyogo.jp sb.ua sblo.jp sc.cn sc.gov.br sc.ke sc.kr sc.leg.br sc.ls sc.tz sc.ug sc.us scalebook.scw.cloud scbl.fr-par.scw.cloud scbl.nl-ams.scw.cloud scbl.pl-waw.scw.cloud sch.ac sch.ae sch.bd sch.id sch.ir sch.jo sch.lk sch.ly sch.ng sch.qa sch.sa sch.ss sch.tf sch.wf sch.zm schokokeks.net school.ge school.in school.nz school.za schoolbus.jp schuldock.de schulplattform.de schulserver.de sci.eg scientist.aero scrapper-site.net scrapping.cc scw.site sd.cn sd.us sdn.gov.pl sdscloud.pl se.eu.org se.gov.br se.leg.br se.net sea.wa.us seattle.wa.us sebastopol.ua sec.ps secret.jp securitytactics.com seg.ar seg.br seidat.net seihi.nagasaki.jp seika.kyoto.jp seiro.niigata.jp seirou.niigata.jp seiyo.ehime.jp sejny.pl sekd1.beebyteapp.io seki.gifu.jp sekigahara.gifu.jp sekikawa.niigata.jp sel.no selbu.no selfip.biz selfip.com selfip.info selfip.net selfip.org selje.no seljord.no sellfy.store sells-for-less.com sells-for-u.com sells-it.net sellsyourhome.org semboku.akita.jp semine.miyagi.jp senasa.ar sennan.osaka.jp senseering.net seoul.kr seprox.hooc.me sequim.wa.us sera.hiroshima.jp seranishi.hiroshima.jp servebbs.com servebbs.net servebbs.org servebeer.com serveblog.net servebolt.cloud servecounterstrike.com serveexchange.com serveftp.com serveftp.net serveftp.org servegame.com servegame.org servehalflife.com servehttp.com servehumour.com serveirc.com serveminecraft.net servemp3.com serveo.net servep2p.com servepics.com servequake.com server-on.net servername.us servesarcasm.com service.gov.scot service.gov.uk service.one servicebus.usgovcloudapi.net servicebus.windows.net services.aero setagaya.tokyo.jp seto.aichi.jp setouchi.okayama.jp settsu.osaka.jp sevastopol.ua sex.hu sex.pl sf.no sg-1.paas.massivegrid.net sg.object.ncloudstorage.com sg.object.private.ncloudstorage.com sg.objectstorage.ncloud.com sh.cn shacknet.nu shakotan.hokkaido.jp shari.hokkaido.jp sheezy.games shelton.wa.us shibata.miyagi.jp shibata.niigata.jp shibecha.hokkaido.jp shibetsu.hokkaido.jp shibukawa.gunma.jp shibuya.tokyo.jp shichikashuku.miyagi.jp shichinohe.aomori.jp shiga.jp shiiba.miyazaki.jp shijonawate.osaka.jp shika.ishikawa.jp shikabe.hokkaido.jp shikama.miyagi.jp shikaoi.hokkaido.jp shikatsu.aichi.jp shiki.saitama.jp shikokuchuo.ehime.jp shima.mie.jp shimabara.nagasaki.jp shimada.shizuoka.jp shimamaki.hokkaido.jp shimamoto.osaka.jp shimane.jp shimane.shimane.jp shimizu.hokkaido.jp shimizu.shizuoka.jp shimoda.shizuoka.jp shimodate.ibaraki.jp shimofusa.chiba.jp shimogo.fukushima.jp shimoichi.nara.jp shimoji.okinawa.jp shimokawa.hokkaido.jp shimokitayama.nara.jp shimonita.gunma.jp shimonoseki.yamaguchi.jp shimosuwa.nagano.jp shimotsuke.tochigi.jp shimotsuma.ibaraki.jp shinagawa.tokyo.jp shinanomachi.nagano.jp shingo.aomori.jp shingu.fukuoka.jp shingu.hyogo.jp shingu.wakayama.jp shinichi.hiroshima.jp shinjo.nara.jp shinjo.okayama.jp shinjo.yamagata.jp shinjuku.tokyo.jp shinkamigoto.nagasaki.jp shinonsen.hyogo.jp shinshinotsu.hokkaido.jp shinshiro.aichi.jp shinto.gunma.jp shintoku.hokkaido.jp shintomi.miyazaki.jp shinyoshitomi.fukuoka.jp shiogama.miyagi.jp shiojiri.nagano.jp shioya.tochigi.jp ship.place shipo.dev shipstatic.com shiptoday.app shiptoday.build shirahama.wakayama.jp shirakawa.fukushima.jp shirakawa.gifu.jp shirako.chiba.jp shiranuka.hokkaido.jp shiraoi.hokkaido.jp shiraoka.saitama.jp shirataka.yamagata.jp shiriuchi.hokkaido.jp shiroi.chiba.jp shiroishi.miyagi.jp shiroishi.saga.jp shirosato.ibaraki.jp shishikui.tokushima.jp shiso.hyogo.jp shisui.chiba.jp shitara.aichi.jp shiwa.iwate.jp shizukuishi.iwate.jp shizuoka.jp shizuoka.shizuoka.jp shobara.hiroshima.jp shonai.fukuoka.jp shonai.yamagata.jp shoo.okayama.jp shop.brendly.ba shop.brendly.hr shop.brendly.rs shop.bw shop.ht shop.hu shop.pl shop.ro shop.th shoparena.pl shopitsite.com shopselect.net shopware.shop shopware.store show.aero showa.fukushima.jp showa.gunma.jp showa.yamanashi.jp shunan.yamaguchi.jp si.eu.org si.it sic.it sicilia.it sicily.it siellak.no siena.it sieradz.pl sigdal.no siiites.com siljan.no silverdale.wa.us simple-url.com simplesite.com simplesite.com.br simplesite.gr simplesite.pl simularbox.app siracusa.it sirdal.no site.hosting-cluster.nl site.rb-hosting.io site.tb-hosting.com site.transip.me site.webhosting.be siteleaf.net sites.aspirethemes.com sites.reliantlabs.dev sjc.br sk.ca sk.eu.org skanit.no skanland.no skaun.no skedsmo.no skedsmokorset.no ski.no skien.no skierniewice.pl skierva.no skiptvet.no skjak.no skjervoy.no sklep.pl sko.gov.pl skoczow.pl skodje.no skr.jp skydiving.aero skyscribe.site slask.pl slattum.no sld.do sld.pa slg.br sliplane.app slupsk.pl slz.br sm.run sm.ua small-web.org smartlabeling.scw.cloud smithbox.dev smola.no smushcdn.com sn.cn sn.mynetname.net snaase.no snasa.no snillfjord.no snoasa.no so.gov.pl so.it sobetsu.hokkaido.jp soc.dz soc.lk soc.srcf.net sochi.su social.br soctrang.vn sodegaura.chiba.jp soeda.fukuoka.jp softr.app software.aero sogndal.no sogne.no soja.okayama.jp soka.saitama.jp sokndal.no sol.site sola.no solidres.page solund.no soma.fukushima.jp somna.no sondre-land.no sondrio.it songdalen.no soni.nara.jp sonla.vn soo.kagoshima.jp sopot.pl sor-aurdal.no sor-fron.no sor-odal.no sor-varanger.no sorfold.no sorocaba.br sorreisa.no sortland.no sorum.no sos.pl sosa.chiba.jp sosnowiec.pl soundcast.me sourcecraft.site southafricanorth-01.azurewebsites.net southafricawest-01.azurewebsites.net southcentralus-01.azurewebsites.net southcentralus2-01.azurewebsites.net southeastasia-01.azurewebsites.net southeastus5-01.azurewebsites.net southindia-01.azurewebsites.net sowa.ibaraki.jp sp.gov.br sp.it sp.leg.br space-to-rent.com space.fast spaincentral-01.azurewebsites.net spawnbase.app spb.ru spb.su spdns.de spdns.eu spdns.org spheron.live sphinx.mythic-beasts.com spjelkavik.no sport.eg sport.hu sprites.app spryt.net spydeberg.no square.site square7.ch square7.de square7.net squares.net sr.gov.pl sr.it srht.site srv.br srv.us srvdns.de sryze.cc ss.it ssl.origin.cdn77-secure.org st.no staba.jp stackhero-network.com stackit.gg stackit.rocks stackit.run stackit.zone stage.nodeart.io staging.expo.app staging.weweb.app staging.wordsmithmcpcontent.com stalowa-wola.pl stange.no starachowice.pl stargard.pl starostwo.gov.pl stat.no stathelle.no static-access.net static.hf.space static.observableusercontent.com statichost.page staticrun.app statikcms.app stavanger.no stavern.no steigen.no steinkjer.no sth.ac.at stjordal.no stjordalshalsen.no stokke.no stor-elvdal.no storage.googleapis.com storage.supabase.co storage.yandexcloud.net stord.no stordal.no store.bb store.cv store.dk store.nf store.ro store.st store.ve storebase.store storfjord.no strand.no stranda.no strapiapp.com streak-link.com streaklinks.com streakusercontent.com streamlit.app streamlitapp.com stripper.jp stryn.no student.aero studio-fips.us-gov-east-1.sagemaker.aws studio-fips.us-gov-west-1.sagemaker.aws studio.af-south-1.sagemaker.aws studio.ap-east-1.sagemaker.aws studio.ap-northeast-1.sagemaker.aws studio.ap-northeast-2.sagemaker.aws studio.ap-northeast-3.sagemaker.aws studio.ap-south-1.sagemaker.aws studio.ap-southeast-1.sagemaker.aws studio.ap-southeast-2.sagemaker.aws studio.ap-southeast-3.sagemaker.aws studio.ca-central-1.sagemaker.aws studio.cn-north-1.sagemaker.com.cn studio.cn-northwest-1.sagemaker.com.cn studio.eu-central-1.sagemaker.aws studio.eu-central-2.sagemaker.aws studio.eu-north-1.sagemaker.aws studio.eu-south-1.sagemaker.aws studio.eu-south-2.sagemaker.aws studio.eu-west-1.sagemaker.aws studio.eu-west-2.sagemaker.aws studio.eu-west-3.sagemaker.aws studio.il-central-1.sagemaker.aws studio.me-central-1.sagemaker.aws studio.me-south-1.sagemaker.aws studio.sa-east-1.sagemaker.aws studio.us-east-1.sagemaker.aws studio.us-east-2.sagemaker.aws studio.us-gov-east-1.sagemaker.aws studio.us-gov-west-1.sagemaker.aws studio.us-west-1.sagemaker.aws studio.us-west-2.sagemaker.aws stuff-4-sale.org stuff-4-sale.us stufftoread.com su.it sub.jp subsc-pay.com subsc-pay.net subscribepage.io sud-sardegna.it suddn.page sudsardegna.it sue.fukuoka.jp suedtirol.it suginami.tokyo.jp sugito.saitama.jp suifu.ibaraki.jp suita.osaka.jp sukagawa.fukushima.jp sukumo.kochi.jp sula.no suldal.no suli.hu sumida.tokyo.jp sumita.iwate.jp sumomo.ne.jp sumoto.hyogo.jp sumoto.kumamoto.jp sumy.ua sunagawa.hokkaido.jp sund.no sunndal.no sunnyday.jp suohkan.no supabase.co supabase.in supabase.net supersale.jp support.site surge.sh surnadal.no surveys.so susaki.kochi.jp susono.shizuoka.jp suwa.nagano.jp suwalki.pl suzaka.nagano.jp suzu.ishikawa.jp suzuka.mie.jp sv.it svalbard.no sveio.no svelvik.no svn-repos.de swedencentral-01.azurewebsites.net swedensouth-01.azurewebsites.net sweetpepper.org swidnica.pl swidnik.pl swiebodzin.pl swinoujscie.pl switzerlandnorth-01.azurewebsites.net switzerlandwest-01.azurewebsites.net sx.cn sykkylven.no syncloud.it synology.me sytes.net szczecin.pl szczytno.pl szex.hu szkola.pl t.bg t.se t3.storage.dev t3.storageapi.dev ta.it taa.it tabayama.yamanashi.jp tabitorder.co.il tabuse.yamaguchi.jp tachiarai.fukuoka.jp tachikawa.tokyo.jp tadaoka.osaka.jp tado.mie.jp tadotsu.kagawa.jp tagajo.miyagi.jp tagami.niigata.jp tagawa.fukuoka.jp tahara.aichi.jp taifun-dns.de taiji.wakayama.jp taiki.hokkaido.jp taiki.mie.jp tainai.niigata.jp taira.toyama.jp taishi.hyogo.jp taishi.osaka.jp taishin.fukushima.jp taito.tokyo.jp taiwa.miyagi.jp taiwannorth-01.azurewebsites.net taiwannorthwest-01.azurewebsites.net tajimi.gifu.jp tajiri.osaka.jp taka.hyogo.jp takagi.nagano.jp takahagi.ibaraki.jp takahama.aichi.jp takahama.fukui.jp takaharu.miyazaki.jp takahashi.okayama.jp takahata.yamagata.jp takaishi.osaka.jp takamatsu.kagawa.jp takamori.kumamoto.jp takamori.nagano.jp takanabe.miyazaki.jp takanezawa.tochigi.jp takaoka.toyama.jp takarazuka.hyogo.jp takasago.hyogo.jp takasaki.gunma.jp takashima.shiga.jp takasu.hokkaido.jp takata.fukuoka.jp takatori.nara.jp takatsuki.osaka.jp takatsuki.shiga.jp takayama.gifu.jp takayama.gunma.jp takayama.nagano.jp takazaki.miyazaki.jp takehara.hiroshima.jp taketa.oita.jp taketomi.okinawa.jp taki.mie.jp takikawa.hokkaido.jp takino.hyogo.jp takinoue.hokkaido.jp takko.aomori.jp tako.chiba.jp taku.saga.jp tama.tokyo.jp tamakawa.fukushima.jp tamaki.mie.jp tamamura.gunma.jp tamano.okayama.jp tamatsukuri.ibaraki.jp tamayu.shimane.jp tamba.hyogo.jp tana.no tanabe.kyoto.jp tanabe.wakayama.jp tanagura.fukushima.jp tananger.no tank.jp tanohata.iwate.jp tara.saga.jp tarama.okinawa.jp taranto.it targi.pl tarnobrzeg.pl tarui.gifu.jp tarumizu.kagoshima.jp tas.au tas.edu.au tas.gov.au tashkent.su tatebayashi.gunma.jp tateshina.nagano.jp tateyama.chiba.jp tateyama.toyama.jp tatsuno.hyogo.jp tatsuno.nagano.jp taveusercontent.com tawaramoto.nara.jp taxi.aero taxi.br tayninh.vn tc.br tche.br tcp4.me te.it te.ua teaches-yoga.com tec.br tec.mi.us tec.ve tech.ec tech.orange tecnologia.bo tel.tr telebit.app telebit.io teleport.sh temp-dns.com tempio-olbia.it tempioolbia.it tempurl.host tendo.yamagata.jp tenei.fukushima.jp tenkawa.nara.jp tenri.nara.jp teo.br teramo.it termez.su terni.it ternopil.ua terramind.io teshikaga.hokkaido.jp test-iserv.de test.tj tests.cx tgory.pl thaibinh.vn thainguyen.vn thanhhoa.vn thanhphohochiminh.vn the.br thefusebase.app theshop.jp theworkpc.com thick.jp thingdustdata.com threadedstack.dev thruhere.net thuathienhue.vn tickets.io tiengiang.vn time.no tingvoll.no tinn.no tj.cn tjeldsund.no tjielte.no tjome.no tksat.bo tlon.network tm.cy tm.dz tm.fr tm.hu tm.km tm.mc tm.no tm.pl tm.ro tm.se tm.za tmp.br tmp.now tn.it tn.oxa.cloud tn.us tnas.online tnx.ge to.gov.br to.it to.leg.br toba.mie.jp tobe.ehime.jp tobetsu.hokkaido.jp tobishima.aichi.jp tochigi.jp tochigi.tochigi.jp tochio.niigata.jp toda.saitama.jp toei.aichi.jp toga.toyama.jp togakushi.nagano.jp togane.chiba.jp togitsu.nagasaki.jp togliatti.su togo.aichi.jp togura.nagano.jp tohma.hokkaido.jp tohnosho.chiba.jp toho.fukuoka.jp tokai.aichi.jp tokai.ibaraki.jp tokamachi.niigata.jp tokashiki.okinawa.jp toki.gifu.jp tokigawa.saitama.jp tokke.no tokoname.aichi.jp tokorozawa.saitama.jp tokushima.jp tokushima.tokushima.jp tokuyama.yamaguchi.jp tokyo.jp tolga.no tomakomai.hokkaido.jp tomari.hokkaido.jp tome.miyagi.jp tomi.nagano.jp tomigusuku.okinawa.jp tomika.gifu.jp tomioka.gunma.jp tomisato.chiba.jp tomiya.miyagi.jp tomobe.ibaraki.jp tonaki.okinawa.jp tonami.toyama.jp tondabayashi.osaka.jp tone.ibaraki.jp tonkotsu.jp tono.iwate.jp tonosho.kagawa.jp tonsberg.no toolforge.org toon.ehime.jp topaz.ne.jp torahime.shiga.jp toride.ibaraki.jp torino.it torproject.net torsken.no torun.pl tos.it tosa.kochi.jp tosashimizu.kochi.jp toscana.it toshima.tokyo.jp tosu.saga.jp tottori.jp tottori.tottori.jp tourism.bj tourism.pl tourism.tn towada.aomori.jp townnews-staging.com toya.hokkaido.jp toyako.hokkaido.jp toyama.jp toyama.toyama.jp toyo.kochi.jp toyoake.aichi.jp toyohashi.aichi.jp toyokawa.aichi.jp toyonaka.osaka.jp toyone.aichi.jp toyono.osaka.jp toyooka.hyogo.jp toyosato.shiga.jp toyota.aichi.jp toyota.yamaguchi.jp toyotomi.hokkaido.jp toyotsu.fukuoka.jp toyoura.hokkaido.jp tozawa.yamagata.jp tozsde.hu tp.it tr.eu.org tr.it tr.no tra.kp trader.aero trading.aero traeumtgerade.de trafficmanager.net trafficplex.cloud trainer.aero trana.no tranby.no trani-andria-barletta.it trani-barletta-andria.it traniandriabarletta.it tranibarlettaandria.it tranoy.no transfer-webapp-fips.us-gov-east-1.on.aws transfer-webapp-fips.us-gov-west-1.on.aws transfer-webapp.af-south-1.on.aws transfer-webapp.ap-east-1.on.aws transfer-webapp.ap-east-2.on.aws transfer-webapp.ap-northeast-1.on.aws transfer-webapp.ap-northeast-2.on.aws transfer-webapp.ap-northeast-3.on.aws transfer-webapp.ap-south-1.on.aws transfer-webapp.ap-south-2.on.aws transfer-webapp.ap-southeast-1.on.aws transfer-webapp.ap-southeast-2.on.aws transfer-webapp.ap-southeast-3.on.aws transfer-webapp.ap-southeast-4.on.aws transfer-webapp.ap-southeast-5.on.aws transfer-webapp.ap-southeast-6.on.aws transfer-webapp.ap-southeast-7.on.aws transfer-webapp.ca-central-1.on.aws transfer-webapp.ca-west-1.on.aws transfer-webapp.cn-north-1.on.amazonwebservices.com.cn transfer-webapp.cn-northwest-1.on.amazonwebservices.com.cn transfer-webapp.eu-central-1.on.aws transfer-webapp.eu-central-2.on.aws transfer-webapp.eu-north-1.on.aws transfer-webapp.eu-south-1.on.aws transfer-webapp.eu-south-2.on.aws transfer-webapp.eu-west-1.on.aws transfer-webapp.eu-west-2.on.aws transfer-webapp.eu-west-3.on.aws transfer-webapp.eusc-de-east-1.on.amazonwebservices.eu transfer-webapp.il-central-1.on.aws transfer-webapp.me-central-1.on.aws transfer-webapp.me-south-1.on.aws transfer-webapp.mx-central-1.on.aws transfer-webapp.sa-east-1.on.aws transfer-webapp.us-east-1.on.aws transfer-webapp.us-east-2.on.aws transfer-webapp.us-gov-east-1.on.aws transfer-webapp.us-gov-west-1.on.aws transfer-webapp.us-west-1.on.aws transfer-webapp.us-west-2.on.aws translate.goog transporte.bo trapani.it travel.in travel.pl travinh.vn trd.br trentin-sud-tirol.it trentin-sudtirol.it trentin-sued-tirol.it trentin-suedtirol.it trentino-a-adige.it trentino-aadige.it trentino-alto-adige.it trentino-altoadige.it trentino-s-tirol.it trentino-stirol.it trentino-sud-tirol.it trentino-sudtirol.it trentino-sued-tirol.it trentino-suedtirol.it trentino.it trentinoa-adige.it trentinoaadige.it trentinoalto-adige.it trentinoaltoadige.it trentinos-tirol.it trentinostirol.it trentinosud-tirol.it trentinosued-tirol.it trentinosuedtirol.it trentinsud-tirol.it trentinsudtirol.it trentinsued-tirol.it trentinsuedtirol.it trento.it treviso.it trieste.it troandin.no trogstad.no troitsk.su tromsa.no tromso.no trondheim.no try-snowplow.com trycloudflare.com trysil.no ts.it ts.net tselinograd.su tsk.tr tsu.mie.jp tsubame.niigata.jp tsubata.ishikawa.jp tsubetsu.hokkaido.jp tsuchiura.ibaraki.jp tsuga.tochigi.jp tsugaru.aomori.jp tsuiki.fukuoka.jp tsukigata.hokkaido.jp tsukiyono.gunma.jp tsukuba.ibaraki.jp tsukui.kanagawa.jp tsukumi.oita.jp tsumagoi.gunma.jp tsunan.niigata.jp tsuno.kochi.jp tsuno.miyazaki.jp tsuru.yamanashi.jp tsuruga.fukui.jp tsurugashima.saitama.jp tsurugi.ishikawa.jp tsuruoka.yamagata.jp tsuruta.aomori.jp tsushima.aichi.jp tsushima.nagasaki.jp tsuwano.shimane.jp tsuyama.okayama.jp tt.im tul.ec tula.su tuleap-partners.com tun.unrent.page tunk.org tunnelmole.net tur.ar tur.br tur.ec turek.pl turin.it turystyka.pl tuscany.it tuva.su tuxfamily.org tuyenquang.vn tv.bb tv.bd tv.bo tv.br tv.eg tv.im tv.in tv.it tv.jo tv.sd tv.tr tv.tz tvedestrand.no tw.cn twmail.cc twmail.net twmail.org tx.us tychy.pl tydal.no tynset.no typedream.app typo3server.info tysfjord.no tysnes.no tysvar.no tz.kg u.bg u.channelsdvr.net u.se uaecentral-01.azurewebsites.net uaenorth-01.azurewebsites.net ub.in ube.yamaguchi.jp uber.space uchihara.ibaraki.jp uchiko.ehime.jp uchinada.ishikawa.jp uchinomi.kagawa.jp ud.it uda.nara.jp udi.br udine.it udono.mie.jp ueda.nagano.jp ueno.gunma.jp uenohara.yamanashi.jp uenorge.no ufcfan.org ug.gov.pl ugim.gov.pl uh-oh.jp ui.nabu.casa uio.ec uji.kyoto.jp ujiie.tochigi.jp ujitawara.kyoto.jp uk.app uk.cc uk.com uk.eu.org uk.in uk.net uk.oxa.cloud uk.primetel.cloud uk.reclaim.cloud uki.kumamoto.jp ukiha.fukuoka.jp uksouth-01.azurewebsites.net ukwest-01.azurewebsites.net ullensaker.no ullensvang.no ulsan.kr ulstein.no ulvik.no um.gov.pl umaji.kochi.jp umb.it umbria.it umi.fukuoka.jp umig.gov.pl umso.co unazuki.toyama.jp uncld.dev under.jp undo.jp uni5.net unicloud.pl union.aero unison-services.cloud univ.bj univ.sn unjarga.no unnan.shimane.jp unrent.page unusualperson.com unzen.nagasaki.jp uonuma.niigata.jp uozu.toyama.jp up.in up.railway.app upow.gov.pl upper.jp uppo.gov.pl upsunapp.com urakawa.hokkaido.jp urasoe.okinawa.jp urausu.hokkaido.jp urawa.saitama.jp urayasu.chiba.jp urbino-pesaro.it urbinopesaro.it ureshino.mie.jp uri.arpa url.tw urn.arpa urown.cloud uruma.okinawa.jp uryu.hokkaido.jp us-1.evennode.com us-2.evennode.com us-3.evennode.com us-4.evennode.com us-east-1.amazonaws.com us-east-1.convex.cloud us-east-1.convex.site us-east-1.elasticbeanstalk.com us-east-2.elasticbeanstalk.com us-gov-east-1.elasticbeanstalk.com us-gov-west-1.elasticbeanstalk.com us-west-1.elasticbeanstalk.com us-west-2.elasticbeanstalk.com us.cc us.ci us.com us.eu.org us.gov.pl us.in us.kg us.ngrok.io us.object.ncloudstorage.com us.org us.platform.sh us.reclaim.cloud us.ug us.vesence.app us1-plenit.com usa.oita.jp user.aseinet.ne.jp user.party.eus user.srcf.net user.webaccel.jp usercontent.jp usercontent.me usgovcloudapp.net usgovtrafficmanager.net ushiku.ibaraki.jp usr.cloud.muni.cz ustka.pl usui.fukuoka.jp usuki.oita.jp ut.us utashinai.hokkaido.jp utazas.hu utazu.kagawa.jp uto.kumamoto.jp utsira.no utsunomiya.tochigi.jp utwente.io uw.gov.pl uwajima.ehime.jp uwu.ai uz.ua uzhgorod.ua uzhhorod.ua uzs.gov.pl v-info.info v.bg v.ua v0.build v6.army v6.navy v6.rocks va.it va.no va.us vaapste.no vadso.no vaga.no vagan.no vagsoy.no vaksdal.no val-d-aosta.it val-daosta.it val.run vald-aosta.it valer.hedmark.no valer.ostfold.no valle-aosta.it valle-d-aosta.it valle-daosta.it valle.no valleaosta.it valled-aosta.it valledaosta.it vallee-aoste.it vallee-d-aoste.it valleeaoste.it valleedaoste.it vang.no vanylven.no vao.it vapor.cloud vaporcloud.io var.re vardo.no varese.it varggat.no varoy.no vb.it vc.it vda.it ve.it vefsn.no vega.no vegarshei.no velvet.jp ven.it veneto.it venezia.it venice.it vennesla.no verbania.it verbano-cusio-ossola.it vercel.app vercel.dev vercel.run vercelli.it verdal.no verona.it verran.no verse.jp versus.jp vesence.app vestby.no vestnes.no vestre-slidre.no vestre-toten.no vestvagoy.no vet.br vet.ec veterinaire.fr veterinaire.km vevelstad.no vf.no vfs.cloud9.af-south-1.amazonaws.com vfs.cloud9.ap-east-1.amazonaws.com vfs.cloud9.ap-northeast-1.amazonaws.com vfs.cloud9.ap-northeast-2.amazonaws.com vfs.cloud9.ap-northeast-3.amazonaws.com vfs.cloud9.ap-south-1.amazonaws.com vfs.cloud9.ap-southeast-1.amazonaws.com vfs.cloud9.ap-southeast-2.amazonaws.com vfs.cloud9.ca-central-1.amazonaws.com vfs.cloud9.eu-central-1.amazonaws.com vfs.cloud9.eu-north-1.amazonaws.com vfs.cloud9.eu-south-1.amazonaws.com vfs.cloud9.eu-west-1.amazonaws.com vfs.cloud9.eu-west-2.amazonaws.com vfs.cloud9.eu-west-3.amazonaws.com vfs.cloud9.il-central-1.amazonaws.com vfs.cloud9.me-south-1.amazonaws.com vfs.cloud9.sa-east-1.amazonaws.com vfs.cloud9.us-east-1.amazonaws.com vfs.cloud9.us-east-2.amazonaws.com vfs.cloud9.us-west-1.amazonaws.com vfs.cloud9.us-west-2.amazonaws.com vgs.no vi.it vi.us vibehost.space vibekit.page vibo-valentia.it vibovalentia.it vic.au vic.edu.au vic.gov.au vicenza.it vicp.fun video.hu view.fast vik.no vikna.no vindafjord.no vinhlong.vn vinhphuc.vn vinnica.ua vinnytsia.ua vip.jelastic.cloud virtual-user.de virtualserver.io virtualuser.de visordeploy.com vistablog.ir viterbo.it vivenushop.com vivenushop.dev vivian.jp vix.br vki.kr vladikavkaz.ru vladikavkaz.su vladimir.ru vladimir.su vlog.br vn.ua voagat.no voati.host volda.no vologda.su volyn.ua voorloper.cloud voss.no vossevangen.no vp4.me vpndns.net vpnplus.to vps-host.net vps.hrsn.net vps.mcdir.ru vr.it vs.it vs.mythic-beasts.com vt.it vt.us vusercontent.net vv.it w-corp-staticblitz.com w-credentialless-staticblitz.com w-staticblitz.com w.bg w.se wa.au wa.edu.au wa.gov.au wa.us wada.nagano.jp wajiki.tokushima.jp wajima.ishikawa.jp wakasa.fukui.jp wakasa.tottori.jp wakayama.jp wakayama.wakayama.jp wake.okayama.jp wakkanai.hokkaido.jp wakuya.miyagi.jp wal.app walbrzych.pl wanouchi.gifu.jp warabi.saitama.jp warmia.pl warszawa.pl washtenaw.mi.us wasmer.app wassamu.hokkaido.jp watarai.mie.jp watari.miyagi.jp watson.jp waw.pl waw.scw.site wazuka.kyoto.jp we.bs web.app web.bo web.core.usgovcloudapi.net web.core.windows.net web.do web.erp.dev web.gu web.id web.in web.lk web.nf web.ni web.pk web.tj web.tr web.val.run web.ve web.za webadorsite.com webflow.io webflowtest.io webhop.biz webhop.info webhop.me webhop.net webhop.org webhosting.be weblike.jp webredirect.org website.k2.cloud website.one website.ru-msk.k2.cloud website.ru-spb.k2.cloud website.yandexcloud.net websitebuilder.online websozai.jp webspace-host.com webspace.rocks webspaceconfig.de webthings.io webview-assets.aws-cloud9.af-south-1.amazonaws.com webview-assets.aws-cloud9.ap-east-1.amazonaws.com webview-assets.aws-cloud9.ap-northeast-1.amazonaws.com webview-assets.aws-cloud9.ap-northeast-2.amazonaws.com webview-assets.aws-cloud9.ap-northeast-3.amazonaws.com webview-assets.aws-cloud9.ap-south-1.amazonaws.com webview-assets.aws-cloud9.ap-southeast-1.amazonaws.com webview-assets.aws-cloud9.ap-southeast-2.amazonaws.com webview-assets.aws-cloud9.ca-central-1.amazonaws.com webview-assets.aws-cloud9.eu-central-1.amazonaws.com webview-assets.aws-cloud9.eu-north-1.amazonaws.com webview-assets.aws-cloud9.eu-south-1.amazonaws.com webview-assets.aws-cloud9.eu-west-1.amazonaws.com webview-assets.aws-cloud9.eu-west-2.amazonaws.com webview-assets.aws-cloud9.eu-west-3.amazonaws.com webview-assets.aws-cloud9.il-central-1.amazonaws.com webview-assets.aws-cloud9.me-south-1.amazonaws.com webview-assets.aws-cloud9.sa-east-1.amazonaws.com webview-assets.aws-cloud9.us-east-1.amazonaws.com webview-assets.aws-cloud9.us-east-2.amazonaws.com webview-assets.aws-cloud9.us-west-1.amazonaws.com webview-assets.aws-cloud9.us-west-2.amazonaws.com webview-assets.cloud9.af-south-1.amazonaws.com webview-assets.cloud9.ap-east-1.amazonaws.com webview-assets.cloud9.ap-northeast-1.amazonaws.com webview-assets.cloud9.ap-northeast-2.amazonaws.com webview-assets.cloud9.ap-northeast-3.amazonaws.com webview-assets.cloud9.ap-south-1.amazonaws.com webview-assets.cloud9.ap-southeast-1.amazonaws.com webview-assets.cloud9.ap-southeast-2.amazonaws.com webview-assets.cloud9.ca-central-1.amazonaws.com webview-assets.cloud9.eu-central-1.amazonaws.com webview-assets.cloud9.eu-north-1.amazonaws.com webview-assets.cloud9.eu-south-1.amazonaws.com webview-assets.cloud9.eu-west-1.amazonaws.com webview-assets.cloud9.eu-west-2.amazonaws.com webview-assets.cloud9.eu-west-3.amazonaws.com webview-assets.cloud9.me-south-1.amazonaws.com webview-assets.cloud9.sa-east-1.amazonaws.com webview-assets.cloud9.us-east-1.amazonaws.com webview-assets.cloud9.us-east-2.amazonaws.com webview-assets.cloud9.us-west-1.amazonaws.com webview-assets.cloud9.us-west-2.amazonaws.com weebly.com weeklylottery.org.uk wegrow.pl west1-us.cloudjiffy.net westcentralus-01.azurewebsites.net westeurope-01.azurewebsites.net westeurope.azurestaticapps.net westindia-01.azurewebsites.net westus-01.azurewebsites.net westus2-01.azurewebsites.net westus2.azurestaticapps.net westus3-01.azurewebsites.net whitesnow.jp whm.fr-par.scw.cloud whm.nl-ams.scw.cloud wi.us wielun.pl wien.funkfeuer.at wif.gov.pl wiih.gov.pl wiki.bo wiki.br winb.gov.pl windsurf.app windsurf.build wios.gov.pl wirechunk.site wiredbladehosting.com witd.gov.pl with.playit.plus withamp.app withgoogle.com withyoutube.com wiw.gov.pl wix.run wixsite.com wixstudio.com wixstudio.io wjg.jp wkz.gov.pl wlocl.pl wloclawek.pl wmcloud.org wmflabs.org wnext.app wodzislaw.pl wolkie.dev wolomin.pl woltlab-demo.com wordpress.com wordsmithmcpcontent.com workers.dev workinggroup.aero workisboring.com works.aero worse-than.tv wp2.host wpdevcloud.com wpenginepowered.com wphostedmail.com wpmucdn.com wpmudev.host wpsquared.site writesthisblog.com wroc.pl wroclaw.pl wsa.gov.pl wskr.gov.pl wsse.gov.pl wuoz.gov.pl wv.us www.ro wwxx.uk wy.us wz.io wz.org wzmiuw.gov.pl x.bg x.mythic-beasts.com x.se x0.com x0.to x443.pw xen.prgmr.com xii.jp xj.cn xmit.dev xn--0trq7p7nn.jp xn--12c1fe0br.xn--o3cw4h xn--12cfi8ixb8l.xn--o3cw4h xn--12co0c3b4eva.xn--o3cw4h xn--1ctwo.jp xn--1lqs03n.jp xn--1lqs71d.jp xn--2m4a15e.jp xn--32vp30h.jp xn--41a.xn--p1acf xn--4dbgdty6c.xn--4dbrk0ce xn--4it168d.jp xn--4it797k.jp xn--4pvxs.jp xn--55qx5d.cn xn--55qx5d.hk xn--55qx5d.xn--j6w193g xn--5dbhl8d.xn--4dbrk0ce xn--5js045d.jp xn--5rtp49c.jp xn--5rtq34k.jp xn--6btw5a.jp xn--6orx2r.jp xn--7t0a264c.jp xn--80aaa0cvac.xn--p1acf xn--80au.xn--90a3ac xn--8dbq2a.xn--4dbrk0ce xn--8ltr62k.jp xn--8pvr4u.jp xn--90a1af.xn--p1acf xn--90amc.xn--p1acf xn--90azh.xn--90a3ac xn--9tfky.id xn--andy-ira.no xn--aroport-bya.ci xn--asky-ira.no xn--aurskog-hland-jnb.no xn--avery-yua.no xn--b-5ga.nordland.no xn--b-5ga.telemark.no xn--balsan-sdtirol-nsb.it xn--bdddj-mrabd.no xn--bearalvhki-y4a.no xn--berlevg-jxa.no xn--bhcavuotna-s4a.no xn--bhccavuotna-k7a.no xn--bidr-5nac.no xn--bievt-0qa.no xn--bjddar-pta.no xn--blt-elab.no xn--bmlo-gra.no xn--bod-2na.no xn--bozen-sdtirol-2ob.it xn--brnny-wuac.no xn--brnnysund-m8ac.no xn--brum-voa.no xn--btsfjord-9za.no xn--bulsan-sdtirol-nsb.it xn--c1avg.xn--90a3ac xn--c1avg.xn--p1acf xn--c3s14m.jp xn--cesena-forl-mcb.it xn--cesenaforl-i8a.it xn--ciqpn.hk xn--d1at.xn--90a3ac xn--d5qv7z876c.jp xn--davvenjrga-y4a.no xn--djrs72d6uy.jp xn--djty4k.jp xn--dnna-gra.no xn--drbak-wua.no xn--dyry-ira.no xn--efvn9s.jp xn--ehqz56n.jp xn--elqq16h.jp xn--eveni-0qa01ga.no xn--f6qx53a.jp xn--finny-yua.no xn--fjord-lra.no xn--fl-zia.no xn--flor-jra.no xn--forl-cesena-fcb.it xn--forlcesena-c8a.it xn--frde-gra.no xn--frna-woa.no xn--frya-hra.no xn--ggaviika-8ya47h.no xn--gildeskl-g0a.no xn--givuotna-8ya.no xn--gjvik-wua.no xn--gls-elac.no xn--gmq050i.hk xn--gmqw5a.hk xn--gmqw5a.xn--j6w193g xn--gnstigbestellen-zvb.de xn--gnstigliefern-wob.de xn--h-2fa.no xn--h1ahn.xn--p1acf xn--h1aliz.xn--p1acf xn--h3cuzk1di.xn--o3cw4h xn--hamary-fya.no xn--hbmer-xqa.no xn--hcesuolo-7ya35b.no xn--hebda8b.xn--4dbrk0ce xn--hery-ira.nordland.no xn--hery-ira.xn--mre-og-romsdal-qqb.no xn--hgebostad-g3a.no xn--hkkinen-5wa.fi xn--hmmrfeasta-s4ac.no xn--hnefoss-q1a.no xn--hobl-ira.no xn--holtlen-hxa.no xn--hpmir-xqa.no xn--hyanger-q1a.no xn--hylandet-54a.no xn--indery-fya.no xn--io0a7i.cn xn--io0a7i.hk xn--j1adp.xn--p1acf xn--j1aef.xn--p1acf xn--j1ael8b.xn--p1acf xn--jlster-bya.no xn--jrpeland-54a.no xn--k7yn95e.jp xn--karlsy-fya.no xn--karmy-yua.no xn--kbrq7o.jp xn--kfjord-iua.no xn--klbu-woa.no xn--klt787d.jp xn--kltp7d.jp xn--kltx9a.jp xn--klty5x.jp xn--koluokta-7ya57h.no xn--krager-gya.no xn--kranghke-b0a.no xn--krdsherad-m8a.no xn--krehamn-dxa.no xn--krjohka-hwab49j.no xn--ksnes-uua.no xn--kvfjord-nxa.no xn--kvitsy-fya.no xn--kvnangen-k0a.no xn--l-1fa.no xn--laheadju-7ya.no xn--langevg-jxa.no xn--lcvr32d.hk xn--ldingen-q1a.no xn--leagaviika-52b.no xn--lesund-hua.no xn--lgrd-poac.no xn--lhppi-xqa.no xn--linds-pra.no xn--loabt-0qa.no xn--lrdal-sra.no xn--lrenskog-54a.no xn--lt-liac.no xn--lten-gra.no xn--lury-ira.no xn--m3ch0j3a.xn--o3cw4h xn--mely-ira.no xn--merker-kua.no xn--mgba3a4f16a.ir xn--mgba3a4fra.ir xn--mjndalen-64a.no xn--mk0axi.hk xn--mkru45i.jp xn--mlatvuopmi-s4a.no xn--mli-tla.no xn--mlselv-iua.no xn--moreke-jua.no xn--mori-qsa.nz xn--mosjen-eya.no xn--mot-tla.no xn--msy-ula0h.no xn--mtta-vrjjat-k7af.no xn--muost-0qa.no xn--mxtq1m.hk xn--mxtq1m.xn--j6w193g xn--nit225k.jp xn--nmesjevuemie-tcba.no xn--nry-yla5g.no xn--ntso0iqx3a.jp xn--ntsq17g.jp xn--nttery-byae.no xn--nvuotna-hwa.no xn--o1ac.xn--90a3ac xn--o1ach.xn--90a3ac xn--o3cyx2a.xn--o3cw4h xn--od0alg.cn xn--od0alg.hk xn--od0alg.xn--j6w193g xn--od0aq3b.hk xn--oppegrd-ixa.no xn--ostery-fya.no xn--osyro-wua.no xn--porsgu-sta26f.no xn--pssu33l.jp xn--qqqt11m.jp xn--rady-ira.no xn--rdal-poa.no xn--rde-ula.no xn--rdy-0nab.no xn--rennesy-v1a.no xn--rhkkervju-01af.no xn--rholt-mra.no xn--rht27z.jp xn--rht3d.jp xn--rht61e.jp xn--risa-5na.no xn--risr-ira.no xn--rland-uua.no xn--rlingen-mxa.no xn--rmskog-bya.no xn--rny31h.jp xn--rros-gra.no xn--rskog-uua.no xn--rst-0na.no xn--rsta-fra.no xn--ryken-vua.no xn--ryrvik-bya.no xn--s-1fa.no xn--sandnessjen-ogb.no xn--sandy-yua.no xn--sdtirol-n2a.it xn--seral-lra.no xn--sgne-gra.no xn--skierv-uta.no xn--skjervy-v1a.no xn--skjk-soa.no xn--sknit-yqa.no xn--sknland-fxa.no xn--slat-5na.no xn--slt-elab.no xn--smla-hra.no xn--smna-gra.no xn--snase-nra.no xn--sndre-land-0cb.no xn--snes-poa.no xn--snsa-roa.no xn--sr-aurdal-l8a.no xn--sr-fron-q1a.no xn--sr-odal-q1a.no xn--sr-varanger-ggb.no xn--srfold-bya.no xn--srreisa-q1a.no xn--srum-gra.no xn--stjrdal-s1a.no xn--stjrdalshalsen-sqb.no xn--stre-toten-zcb.no xn--tjme-hra.no xn--tn0ag.hk xn--tnsberg-q1a.no xn--tor131o.jp xn--trany-yua.no xn--trentin-sd-tirol-rzb.it xn--trentin-sdtirol-7vb.it xn--trentino-sd-tirol-c3b.it xn--trentino-sdtirol-szb.it xn--trentinosd-tirol-rzb.it xn--trentinosdtirol-7vb.it xn--trentinsd-tirol-6vb.it xn--trentinsdtirol-nsb.it xn--trgstad-r1a.no xn--trna-woa.no xn--troms-zua.no xn--tysvr-vra.no xn--uc0atv.hk xn--uc0atv.xn--j6w193g xn--uc0ay4a.hk xn--uist22h.jp xn--uisz3g.jp xn--unjrga-rta.no xn--uuwu58a.jp xn--vads-jra.no xn--valle-aoste-ebb.it xn--valle-d-aoste-ehb.it xn--valleaoste-e7a.it xn--valledaoste-ebb.it xn--vard-jra.no xn--vegrshei-c0a.no xn--vestvgy-ixa6o.no xn--vg-yiab.no xn--vgan-qoa.no xn--vgsy-qoa0j.no xn--vgu402c.jp xn--vler-qoa.hedmark.no xn--vler-qoa.xn--stfold-9xa.no xn--vre-eiker-k8a.no xn--vrggt-xqad.no xn--vry-yla5g.no xn--wcvs22d.hk xn--wcvs22d.xn--j6w193g xn--yer-zna.no xn--ygarden-p1a.no xn--ystre-slidre-ujb.no xn--zbx025d.jp xn--zf0avx.hk xport.free xport.host xport.sh xs4all.space xtooldevice.com xwx.me xx.kg xxx.ec xyz.br xyz.ci xz.cn y.bg y.se yabu.hyogo.jp yabuki.fukushima.jp yachimata.chiba.jp yachiyo.chiba.jp yachiyo.ibaraki.jp yaese.okinawa.jp yahaba.iwate.jp yahiko.niigata.jp yaita.tochigi.jp yaizu.shizuoka.jp yakage.okayama.jp yakumo.hokkaido.jp yakumo.shimane.jp yali.mythic-beasts.com yalta.ua yamada.fukuoka.jp yamada.iwate.jp yamada.toyama.jp yamaga.kumamoto.jp yamagata.gifu.jp yamagata.ibaraki.jp yamagata.jp yamagata.nagano.jp yamagata.yamagata.jp yamaguchi.jp yamakita.kanagawa.jp yamamoto.miyagi.jp yamanakako.yamanashi.jp yamanashi.jp yamanashi.yamanashi.jp yamanobe.yamagata.jp yamanouchi.nagano.jp yamashina.kyoto.jp yamato.fukushima.jp yamato.kanagawa.jp yamato.kumamoto.jp yamatokoriyama.nara.jp yamatotakada.nara.jp yamatsuri.fukushima.jp yamazoe.nara.jp yame.fukuoka.jp yanagawa.fukuoka.jp yanaizu.fukushima.jp yandexcloud.net yao.osaka.jp yaotsu.gifu.jp yarrow-point.wa.us yasaka.nagano.jp yashio.saitama.jp yashiro.hyogo.jp yasu.shiga.jp yasuda.kochi.jp yasugi.shimane.jp yasuoka.nagano.jp yatomi.aichi.jp yatsuka.shimane.jp yatsushiro.kumamoto.jp yawara.ibaraki.jp yawata.kyoto.jp yawatahama.ehime.jp yazu.tottori.jp yenbai.vn yicp.fun yk.ca yn.cn ynh.fr yoichi.hokkaido.jp yoita.niigata.jp yoka.hyogo.jp yokaichiba.chiba.jp yokawa.hyogo.jp yokkaichi.mie.jp yokoshibahikari.chiba.jp yokosuka.kanagawa.jp yokote.akita.jp yokoze.saitama.jp yolasite.com yomitan.okinawa.jp yonabaru.okinawa.jp yonago.tottori.jp yonaguni.okinawa.jp yonezawa.yamagata.jp yono.saitama.jp yorii.saitama.jp yoro.gifu.jp yoshida.saitama.jp yoshida.shizuoka.jp yoshikawa.saitama.jp yoshimi.saitama.jp yoshino.nara.jp yoshinogari.saga.jp yoshioka.gunma.jp yotsukaido.chiba.jp you2.pl yuasa.wakayama.jp yufu.oita.jp yugawa.fukushima.jp yugawara.kanagawa.jp yuki.ibaraki.jp yukuhashi.fukuoka.jp yura.wakayama.jp yurihonjo.akita.jp yusuhara.kochi.jp yusui.kagoshima.jp yuu.yamaguchi.jp yuza.yamagata.jp yuzawa.niigata.jp z.bg z.se za.bz za.com za.net za.org zabc.net zachpomor.pl zagan.pl zakarpattia.ua zakopane.pl zama.kanagawa.jp zamami.okinawa.jp zao.miyagi.jp zap.cloud zaporizhzhe.ua zaporizhzhia.ua zapto.org zarow.pl zeabur.app zentsuji.kagawa.jp zgierz.pl zgora.pl zgorzelec.pl zhitomir.ua zhytomyr.ua zicp.fun zite.so zj.cn zlg.br zombie.jp zone.id zp.gov.pl zp.ua zpisdn.gov.pl zt.ua zushi.kanagawa.jp zz.ac zzo.kr";
  var PSL_EXTRA = ["weebly.com", "wordpress.com", "glitch.me", "surge.sh", "amazonaws.com", "storage.googleapis.com", "ipfs.io", "000webhostapp.com", "godaddysites.com", "mystrikingly.com", "loca.lt", "serveo.net", "blogspot.co.uk", "blogspot.de", "blogspot.fr", "blogspot.in", "blogspot.com.br"];

  // src/domain/net/host.js
  function hostOf(url) {
    try {
      return new URL(String(url)).hostname.toLowerCase();
    } catch (e) {
      return "";
    }
  }
  function stripWww(host) {
    return String(host || "").replace(/^www\./, "");
  }
  var _PSL = new Set((PSL_RULES + " " + (PSL_EXTRA || []).join(" ")).split(/\s+/).filter(Boolean));
  function registrableDomain(host) {
    if (!host) return "";
    const h = stripWww(String(host).toLowerCase());
    if (!h) return "";
    const labels = h.split(".");
    if (labels.length <= 2) return h;
    for (let i = 0; i < labels.length; i++) {
      const cand = labels.slice(i).join(".");
      if (_PSL.has("!" + cand)) return cand;
      const next = i + 1 < labels.length ? labels.slice(i + 1).join(".") : "";
      if (_PSL.has(cand) || next && _PSL.has("*." + next)) {
        return i === 0 ? h : labels.slice(i - 1).join(".");
      }
    }
    return labels.slice(-2).join(".");
  }
  function isPublicSuffix(host) {
    const h = stripWww(String(host || "").toLowerCase()).replace(/\.$/, "");
    if (!h) return false;
    if (_PSL.has(h) || _PSL.has("!" + h)) return true;
    const at = h.indexOf(".");
    return at !== -1 && _PSL.has("*." + h.slice(at + 1));
  }

  // src/domain/download/url.js
  function originOfUrl(url) {
    try {
      const u = new URL(String(url || ""));
      return u.origin === "null" ? "" : u.origin.toLowerCase();
    } catch (e) {
      return "";
    }
  }
  function fileOfUrl(url) {
    try {
      const u = new URL(String(url));
      const arr = u.pathname.split("/");
      return (arr[arr.length - 1] || "").toLowerCase();
    } catch (e) {
      return "";
    }
  }
  var ASSET_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico|heic|heif|tiff?|psd|raw|cr2|nef|mp4|m4v|webm|mkv|mov|avi|mp3|m4a|aac|flac|wav|ogg|oga|opus|woff2?|ttf|otf|eot)$/;
  var ASSET_MIME_RE = /^(image|audio|video|font)\//;
  var HAS_EXT_RE = /\.[a-z0-9]{1,8}$/;
  function isLowRiskAsset(item) {
    if (!item) return false;
    const name = String(item.filename || "").toLowerCase();
    if (name) {
      const base = name.replace(/^.*[\\/]/, "");
      if (ASSET_EXT_RE.test(base)) return true;
      if (HAS_EXT_RE.test(base)) return false;
    }
    const mime = String(item.mime || "").toLowerCase().split(";")[0].trim();
    if (mime && ASSET_MIME_RE.test(mime)) return true;
    const f = fileOfUrl(item.url);
    return !!f && ASSET_EXT_RE.test(f);
  }

  // src/domain/download/gesture.js
  function createGestureModel(opts) {
    const o = opts || {};
    const now = typeof o.now === "function" ? o.now : Date.now;
    const max = Number(o.max) > 0 ? Number(o.max) : STRONG_MAX;
    let lastWeakAt = 0;
    let lastStrongAt = 0;
    const strong = [];
    function note(strength, info, tabId) {
      const t = now();
      lastWeakAt = t;
      if (strength !== "strong") return false;
      lastStrongAt = t;
      const rawFile = String(info && info.file || "").toLowerCase();
      strong.push({
        at: t,
        tabId: tabId != null && tabId >= 0 ? tabId : -1,
        host: String(info && info.host || "").toLowerCase(),
        url: String(info && info.url || ""),
        file: rawFile || fileOfUrl(info && info.url),
        origin: String(info && info.origin || "").toLowerCase(),
        dl: !!(info && info.dl),
        consumed: false
      });
      if (strong.length > max) strong.shift();
      return true;
    }
    function hasWeak(winMs) {
      return lastWeakAt > 0 && now() - lastWeakAt <= winMs;
    }
    function hasStrong(winMs) {
      return lastStrongAt > 0 && now() - lastStrongAt <= winMs;
    }
    function evidence(downloadUrl) {
      const t = now();
      const dHost = hostOf(downloadUrl);
      const dUrl = String(downloadUrl || "");
      const dFile = fileOfUrl(dUrl);
      for (let i = strong.length - 1; i >= 0; i--) {
        const g = strong[i];
        if (t - g.at > STRONG_MATCH_MS) break;
        if (g.host && dHost && g.host === dHost) return "host";
        if (g.url && dUrl && g.url === dUrl) return "url";
        if (g.file && dFile && g.file === dFile) return "file";
      }
      if (hasStrong(STRONG_RECENT_MS)) return "recent";
      return "";
    }
    function list() {
      return strong;
    }
    function consume(index) {
      const g = strong[index];
      if (!g || g.consumed) return false;
      g.consumed = true;
      return true;
    }
    function snapshot(windowMs) {
      const win = Number(windowMs) > 0 ? Number(windowMs) : GESTURE_KEEP_MS;
      const t = now();
      return strong.filter(function(g) {
        return g && t - g.at < win;
      }).slice(-max);
    }
    function hydrate(saved, windowMs) {
      const win = Number(windowMs) > 0 ? Number(windowMs) : GESTURE_KEEP_MS;
      if (!Array.isArray(saved) || !saved.length) return 0;
      const t = now();
      let added = 0;
      saved.forEach(function(g) {
        if (!g || !g.at || t - g.at >= win) return;
        const dup = strong.some(function(x) {
          return x.at === g.at && x.tabId === g.tabId;
        });
        if (!dup) {
          strong.push(g);
          added++;
        }
      });
      strong.sort(function(a, b) {
        return a.at - b.at;
      });
      while (strong.length > max) strong.shift();
      const last = strong[strong.length - 1];
      if (last && last.at > lastStrongAt) lastStrongAt = last.at;
      return added;
    }
    return {
      note,
      hasWeak,
      hasStrong,
      evidence,
      list,
      consume,
      snapshot,
      hydrate
    };
  }

  // src/domain/download/auth-model.js
  function createAuthModel(opts) {
    const o = opts || {};
    const now = typeof o.now === "function" ? o.now : Date.now;
    const grants = {};
    const openers = {};
    const navIntent = {};
    const pending = {};
    const passIds = /* @__PURE__ */ new Map();
    let graceOrigin = "";
    let graceUntil = 0;
    let graceLeft = 0;
    function grant(tabId, origin) {
      if (tabId == null || tabId < 0) return false;
      grants[tabId] = { origin: String(origin || ""), at: now() };
      return true;
    }
    function hasGrant(tabId) {
      return !!(tabId != null && tabId >= 0 && grants[tabId]);
    }
    function revoke(tabId) {
      if (tabId == null) return false;
      let dirty = false;
      if (grants[tabId]) {
        delete grants[tabId];
        dirty = true;
      }
      if (pending[tabId]) {
        delete pending[tabId];
        dirty = true;
      }
      return dirty;
    }
    function setOpener(tabId, openerTabId) {
      if (tabId == null || openerTabId == null) return;
      openers[tabId] = openerTabId;
    }
    function forgetTab(tabId) {
      if (tabId == null) return;
      delete grants[tabId];
      delete pending[tabId];
      delete openers[tabId];
    }
    function setNavIntent(tabId, left, at) {
      if (tabId == null || tabId < 0) return;
      navIntent[tabId] = { at: at != null ? at : now(), left: left != null ? left : 2 };
    }
    function setPending(tabId, item) {
      if (tabId == null || tabId < 0) return false;
      pending[tabId] = item;
      return true;
    }
    function getPending(tabId) {
      return tabId != null ? pending[tabId] || null : null;
    }
    function clearPending(tabId) {
      if (tabId == null || !pending[tabId]) return false;
      delete pending[tabId];
      return true;
    }
    function markPass(id) {
      if (id == null) return;
      const t = now();
      passIds.set(id, t);
      passIds.forEach(function(v, k) {
        if (t - v > AUTH_PASS_TTL_MS) passIds.delete(k);
      });
    }
    function hasPass(id) {
      if (id == null) return false;
      return passIds.has(id);
    }
    function clearPass(id) {
      if (id == null) return false;
      return passIds.delete(id);
    }
    function decide(input) {
      const inp = input || {};
      const t = now();
      const tid = inp.tid != null && inp.tid >= 0 ? inp.tid : -1;
      const gestures = Array.isArray(inp.gestures) ? inp.gestures : [];
      if (tid >= 0 && grants[tid]) return { verdict: "allow", reason: "page", consumeIndex: -1 };
      const iOrigin = originOfUrl(inp.initiator) || originOfUrl(inp.referrer);
      for (let i = gestures.length - 1; i >= 0; i--) {
        const g = gestures[i];
        if (g.consumed) continue;
        if (t - g.at > AUTH_GESTURE_TTL_MS) continue;
        const sameOrigin = !!(iOrigin && g.origin && iOrigin === g.origin);
        const sameTab = !iOrigin && tid >= 0 && g.tabId === tid;
        if (sameOrigin || sameTab) {
          graceOrigin = iOrigin || g.origin || "";
          graceUntil = t + GRACE_MS;
          graceLeft = GRACE_MAX;
          return { verdict: "allow", reason: "gesture", consumeIndex: i };
        }
      }
      if (graceLeft > 0 && t <= graceUntil) {
        if (!graceOrigin || !iOrigin || iOrigin === graceOrigin) {
          graceLeft--;
          return { verdict: "allow", reason: "gesture", consumeIndex: -1 };
        }
      }
      {
        const dHost = (function() {
          try {
            return new URL(String(inp.url || "")).hostname.toLowerCase();
          } catch (e) {
            return "";
          }
        })();
        const dUrl = String(inp.url || "");
        const dFile = (function() {
          try {
            const a = new URL(String(inp.url || "")).pathname.split("/");
            return (a[a.length - 1] || "").toLowerCase();
          } catch (e) {
            return "";
          }
        })();
        for (let i = gestures.length - 1; i >= 0; i--) {
          const g = gestures[i];
          if (g.consumed) continue;
          if (t - g.at > NAV_INTENT_MS) break;
          const hitHost = !!(g.host && dHost && g.host === dHost);
          const hitUrl = !!(g.url && dUrl && g.url === dUrl);
          const hitFile = !!(g.file && dFile && g.file === dFile);
          if (hitHost || hitUrl) {
            graceOrigin = iOrigin || g.origin || "";
            graceUntil = t + GRACE_MS;
            graceLeft = GRACE_MAX;
            return { verdict: "allow", reason: "navlink", consumeIndex: i, evidence: hitHost ? "host" : "url" };
          }
          if (hitFile) markFileOnlyHit(dFile);
        }
      }
      {
        const ni = navIntent[tid];
        if (ni && ni.left > 0 && t - ni.at < NAV_INTENT_MS + 5e3) {
          ni.left--;
          graceOrigin = iOrigin || "";
          graceUntil = t + GRACE_MS;
          graceLeft = GRACE_MAX;
          return { verdict: "allow", reason: "navintent", consumeIndex: -1 };
        }
      }
      if (tid >= 0) {
        const pid = openers[tid];
        const pg = pid != null ? grants[pid] : null;
        if (pg) {
          const pageUrl = String(inp.pageUrl || "");
          const pageOrigin = originOfUrl(pageUrl);
          if (!pageUrl || !pageOrigin || !pg.origin || pageOrigin === pg.origin) {
            grant(tid, pageOrigin || pg.origin);
            return { verdict: "allow", reason: "opener", consumeIndex: -1 };
          }
        }
      }
      return { verdict: "confirm", reason: "", consumeIndex: -1 };
    }
    let fileOnlyHits = 0;
    let lastFileOnlyHit = "";
    function markFileOnlyHit(file) {
      fileOnlyHits++;
      lastFileOnlyHit = String(file || "");
    }
    function takeFileOnlyHits() {
      const r = { count: fileOnlyHits, file: lastFileOnlyHit };
      fileOnlyHits = 0;
      lastFileOnlyHit = "";
      return r;
    }
    function snapshot() {
      const t = now();
      const g = {};
      Object.keys(grants).forEach(function(k) {
        if (t - (grants[k].at || 0) < GRANT_KEEP_MS) g[k] = grants[k];
      });
      const p = {};
      Object.keys(pending).forEach(function(k) {
        if (t - (pending[k].at || 0) < PENDING_KEEP_MS) p[k] = pending[k];
      });
      return { grants: g, pending: p };
    }
    function hydrate(saved) {
      const s = saved || {};
      const hg = s.grants || {};
      Object.keys(hg).forEach(function(k) {
        if (!grants[k]) grants[k] = hg[k];
      });
      const hp = s.pending || {};
      Object.keys(hp).forEach(function(k) {
        if (!pending[k]) pending[k] = hp[k];
      });
    }
    return {
      decide,
      grant,
      hasGrant,
      revoke,
      setOpener,
      forgetTab,
      setNavIntent,
      setPending,
      getPending,
      clearPending,
      markPass,
      hasPass,
      clearPass,
      takeFileOnlyHits,
      snapshot,
      hydrate
    };
  }

  // src/domain/download/site-first.js
  function createSiteRegistry(opts) {
    const o = opts || {};
    const now = typeof o.now === "function" ? o.now : Date.now;
    const max = Number(o.max) > 0 ? Number(o.max) : SITE_FIRST_MAX;
    const ttl = Number(o.ttl) > 0 ? Number(o.ttl) : SITE_FIRST_TTL;
    const seen = {};
    function isSeen(key) {
      if (!key) return true;
      const t = seen[key];
      if (!t) return false;
      if (now() - t > ttl) {
        delete seen[key];
        return false;
      }
      return true;
    }
    function mark(key) {
      if (!key) return false;
      seen[key] = now();
      return true;
    }
    function prune() {
      const t = now();
      const keys = Object.keys(seen);
      if (keys.length > max) {
        keys.sort(function(a, b) {
          return (seen[a] || 0) - (seen[b] || 0);
        });
        keys.slice(0, keys.length - max).forEach(function(k) {
          delete seen[k];
        });
      }
      Object.keys(seen).forEach(function(k) {
        if (t - seen[k] > ttl) delete seen[k];
      });
      return snapshot();
    }
    function snapshot() {
      const out = {};
      Object.keys(seen).forEach(function(k) {
        out[k] = seen[k];
      });
      return out;
    }
    function hydrate(saved) {
      const s = saved || {};
      Object.keys(s).forEach(function(k) {
        if (!seen[k]) seen[k] = s[k];
      });
    }
    return {
      isSeen,
      mark,
      prune,
      snapshot,
      hydrate
    };
  }

  // src/domain/download/analysis-gate.js
  function createAnalysisGate(opts) {
    const analysisState = opts.state.analysisState;
    const heldDownloads = opts.state.heldDownloads;
    const reissuedUrls = opts.state.reissuedUrls;
    const analysisTimers = opts.state.analysisTimers;
    const lastTopUrl = opts.lastTopUrl;
    const parseHost = opts.parseHost;
    const safeTabMsg = opts.safeTabMsg;
    const dlLearn = opts.dlLearn;
    const pauseDownload = opts.pauseDownload;
    const resumeDownload = opts.resumeDownload;
    const cancelAndErase = opts.cancelAndErase;
    const download = opts.download;
    const setTimeoutFn = opts.setTimeout;
    const clearTimeoutFn = opts.clearTimeout;
    const timeoutMs = opts.timeoutMs;
    function anyAnalyzingTab() {
      try {
        for (const id in analysisState) if (analysisState[id] === "analyzing") return Number(id);
      } catch (e) {
      }
      return null;
    }
    function analyzingTabBySource(item) {
      try {
        const src = item && (item.initiator || item.referrer) || "";
        if (!src) return null;
        let h = "";
        try {
          h = new URL(src).hostname.toLowerCase();
        } catch (e) {
          return null;
        }
        if (!h) return null;
        for (const id in analysisState) {
          if (analysisState[id] !== "analyzing") continue;
          const top = lastTopUrl[id] ? parseHost(lastTopUrl[id]) : "";
          if (top && top === h) return Number(id);
        }
      } catch (e) {
      }
      return null;
    }
    function hold(tabId, item) {
      if (!heldDownloads[tabId]) heldDownloads[tabId] = [];
      heldDownloads[tabId].push({ id: item.id, url: item.url, filename: item.filename });
      pauseDownload(item.id);
    }
    function flush(tabId) {
      const held = heldDownloads[tabId];
      if (!held || !held.length) return;
      delete heldDownloads[tabId];
      held.forEach(function(h) {
        if (!h.url) return;
        if (/^(blob:|data:)/i.test(h.url)) {
          try {
            safeTabMsg(tabId, { type: "sf-download-allow-failed", url: h.url });
          } catch (e2) {
          }
          return;
        }
        reissuedUrls.add(h.url);
        try {
          download({ url: h.url, filename: h.filename || "", saveAs: false });
        } catch (e) {
        }
      });
    }
    function drop(tabId, reason) {
      const held = heldDownloads[tabId];
      if (!held || !held.length) {
        delete heldDownloads[tabId];
        return 0;
      }
      const n = held.length;
      delete heldDownloads[tabId];
      try {
        safeTabMsg(tabId, { type: "sf-held-dropped", count: n, reason: reason || "" });
      } catch (e) {
      }
      return n;
    }
    function keepPaused(tabId) {
      const held = heldDownloads[tabId];
      if (!held || !held.length) {
        delete heldDownloads[tabId];
        return 0;
      }
      const n = held.length;
      delete heldDownloads[tabId];
      try {
        safeTabMsg(tabId, { type: "sf-held-timeout", count: n });
      } catch (e) {
      }
      return n;
    }
    function resolve(tabId, level) {
      if (analysisTimers[tabId]) {
        clearTimeoutFn(analysisTimers[tabId]);
        delete analysisTimers[tabId];
      }
      const danger = level === "danger";
      analysisState[tabId] = danger ? "danger" : "safe";
      if (danger) {
        const held = heldDownloads[tabId];
        if (held && held.length) {
          held.forEach(function(h) {
            try {
              const info = { filename: h.filename, from: lastTopUrl[tabId] ? parseHost(lastTopUrl[tabId]) : "" };
              if (lastTopUrl[tabId]) info.fromPage = lastTopUrl[tabId];
              dlLearn(h.url, info);
            } catch (e) {
            }
            try {
              safeTabMsg(tabId, { type: "sf-download-blocked", host: parseHost(h.url), url: h.url, filename: h.filename });
            } catch (e) {
            }
            cancelAndErase(h.id);
          });
        }
        delete heldDownloads[tabId];
      } else {
        const held = heldDownloads[tabId];
        delete heldDownloads[tabId];
        if (held && held.length) {
          held.forEach(function(h) {
            resumeDownload(h.id, function() {
            });
          });
          try {
            safeTabMsg(tabId, { type: "sf-held-resumed", count: held.length });
          } catch (e) {
          }
        }
      }
    }
    function arm(tabId) {
      analysisState[tabId] = "analyzing";
      if (analysisTimers[tabId]) clearTimeoutFn(analysisTimers[tabId]);
      analysisTimers[tabId] = setTimeoutFn(function() {
        if (analysisState[tabId] === "analyzing") {
          analysisState[tabId] = "safe";
          keepPaused(tabId);
        }
        delete analysisTimers[tabId];
      }, timeoutMs);
    }
    return {
      anyAnalyzingTab,
      analyzingTabBySource,
      hold,
      flush,
      drop,
      keepPaused,
      resolve,
      arm
    };
  }

  // src/domain/download/name-signals.js
  var BIDI_CONTROL_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/;
  var HIGH_RISK_NAME_EXT_RE = /\.(?:exe|msi|msix|msixbundle|msp|scr|com|pif|bat|cmd|vbs|vbe|js|jse|wsf|wsh|ps1|hta|lnk|msc|cpl|reg|jar|zip|rar|7z|tgz|gz|tar|bz2|xz|iso|img|dmg|pkg|apk|xapk|app)(?:[?#\s]|$)/i;
  function _text(name) {
    if (name == null) return "";
    let s = String(name);
    try {
      s = decodeURIComponent(s);
    } catch (e) {
    }
    return s.replace(/^.*[\\/]/, "");
  }
  function hasBidiControl(name) {
    const raw = String(name == null ? "" : name);
    if (!raw) return false;
    if (BIDI_CONTROL_RE.test(raw)) return true;
    return BIDI_CONTROL_RE.test(_text(raw));
  }
  function isLureFilename(name, themes) {
    const s = _text(name).toLowerCase();
    if (!s || !HIGH_RISK_NAME_EXT_RE.test(s)) return false;
    const arr = Array.isArray(themes) ? themes : [];
    for (let i = 0; i < arr.length; i++) {
      const kw = String(arr[i] || "").toLowerCase();
      if (kw && s.indexOf(kw) !== -1) return true;
    }
    return false;
  }

  // src/domain/download/auto-guard.js
  var AUTO_ACTION = {
    /** 不干预，交给后续链路 */
    SKIP: "skip",
    /** 静默拦截：取消 + 擦除 + 告知页面 */
    BLOCK: "block",
    /** 暂停 + 人工确认 */
    CONFIRM: "confirm",
    /** 授权模型已放行：还要 markPass + 轻提示，但不是拦截 */
    AUTH_ALLOW: "authAllow",
    /** 走到「要问授权模型」这一步了。授权判定有副作用（消费手势 / 落盘），
     *  必须由编排层真到这一步才调，所以这里先回报「需要」，由它算完再进来一次。 */
    NEED_AUTH: "needAuth"
  };
  function judgeAutoDownload(f) {
    const siteKey = f.siteKey || "";
    if (f.byExtensionOther) return { action: AUTO_ACTION.SKIP, reason: "ext-other", siteKey };
    if (!f.highRisk) {
      if (f.assetSave) return { action: AUTO_ACTION.SKIP, reason: "asset", siteKey };
      if (f.enabledGlobal && f.analyzing && !f.strongGesture) {
        return { action: AUTO_ACTION.BLOCK, reason: "analysis", siteKey };
      }
      if (!f.enabledGlobal || !f.autoDownloadGuard) {
        return { action: AUTO_ACTION.SKIP, reason: "guard-off", siteKey };
      }
      if (!f.gesture && !f.blProtected) {
        return { action: AUTO_ACTION.BLOCK, reason: "auto", siteKey };
      }
      return { action: AUTO_ACTION.SKIP, reason: "gesture", siteKey };
    }
    if (f.hardBad) return { action: AUTO_ACTION.SKIP, reason: "hard-bad", siteKey };
    if (!f.enabledGlobal) return { action: AUTO_ACTION.SKIP, reason: "disabled", siteKey };
    if (!f.autoDownloadGuard && !f.analyzing) {
      return { action: AUTO_ACTION.SKIP, reason: "guard-off", siteKey };
    }
    if (f.bidiName) {
      return { action: AUTO_ACTION.CONFIRM, reason: "bidi-name", siteKey };
    }
    if (siteKey && !f.siteSeen) {
      return {
        action: AUTO_ACTION.CONFIRM,
        reason: f.analyzing ? "analysis" : "siteFirst",
        siteKey,
        // 首站确认在编排层要多打一条日志（reason 可能是 'analysis'，光看 reason 分不出来）
        siteFirst: true
      };
    }
    if (f.authVerdict === void 0) {
      return { action: AUTO_ACTION.NEED_AUTH, reason: "need-auth", siteKey };
    }
    if (f.authVerdict === "allow") {
      return { action: AUTO_ACTION.AUTH_ALLOW, reason: "auth-allow", siteKey };
    }
    return {
      action: AUTO_ACTION.CONFIRM,
      reason: f.analyzing ? "analysis" : "first",
      siteKey
    };
  }

  // src/domain/download/main-guard.js
  var MAIN_ACTION = {
    /** 放行，什么都不做 */
    SKIP: "skip",
    /** 取消下载 */
    BLOCK: "block",
    /** 取消下载 + 弹「询问放行」窗（对其它扩展的分发做兜底） */
    BLOCK_ASK: "blockAsk",
    /** 需要 state 才能判，交给 judgeSourceStage */
    DEFER: "defer"
  };
  function tabIdsOf(tabId) {
    return tabId != null && tabId >= 0 ? [tabId] : [];
  }
  function judgeMainDownload(f) {
    const host = f.host || "";
    const srcHost = f.srcHost || "";
    const none = { host: "", tabIds: [], ask: false };
    if (!f.enabledGlobal || !f.autoBlockDownloads) {
      return { action: MAIN_ACTION.SKIP, reason: "guard-off", ...none };
    }
    if (f.dangerMalicious) {
      return { action: MAIN_ACTION.BLOCK, reason: "safebrowsing", host, tabIds: tabIdsOf(f.tabId), ask: false };
    }
    if (f.tierMain === "bad" || f.tierSrc === "bad") {
      return {
        action: MAIN_ACTION.BLOCK,
        reason: "list",
        ask: false,
        tabIds: tabIdsOf(f.tabId),
        host: f.tierMain === "bad" ? host : srcHost
      };
    }
    if (f.knownBadFilename) {
      return { action: MAIN_ACTION.BLOCK, reason: "filename", host: host || srcHost, tabIds: tabIdsOf(f.tabId), ask: false };
    }
    if (f.trustedDownloadHost) return { action: MAIN_ACTION.SKIP, reason: "trusted", ...none };
    if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: "white-url", ...none };
    if (f.dlBlacklisted) {
      return { action: MAIN_ACTION.BLOCK, reason: "learned", host, tabIds: tabIdsOf(f.tabId), ask: false };
    }
    if (f.extOther) {
      if (f.customWhiteHost) return { action: MAIN_ACTION.SKIP, reason: "ext-white", ...none };
      if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: "ext-white-url", ...none };
      if (f.srcOfficialOrWhite) return { action: MAIN_ACTION.SKIP, reason: "ext-src-trusted", ...none };
      if (f.blProtected) return { action: MAIN_ACTION.SKIP, reason: "ext-protected", ...none };
      if (f.highRisk) {
        return { action: MAIN_ACTION.BLOCK_ASK, reason: "ext-highrisk", host: host || srcHost, tabIds: tabIdsOf(f.tabId), ask: true };
      }
      return { action: MAIN_ACTION.SKIP, reason: "ext-benign", ...none };
    }
    return { action: MAIN_ACTION.DEFER, reason: "need-state", ...none };
  }
  function judgeSourceStage(f) {
    const host = f.host || "";
    const srcHost = f.srcHost || "";
    const tabIds = [f.tabId];
    if (f.dangerSrcHost) {
      return { action: MAIN_ACTION.BLOCK, reason: "source-danger", host: f.dangerSrcHost, tabIds: f.dangerSrcTabIds || [], taint: false };
    }
    if (f.tainted) {
      const t = f.taintedLinkType;
      if (t === "exec" || t === "cloud" || t === "archive" || t === "download") {
        return { action: MAIN_ACTION.BLOCK, reason: "tainted", host, tabIds, taint: false };
      }
    }
    if (f.customWhiteHost) return { action: MAIN_ACTION.SKIP, reason: "custom-white", host: "", tabIds: [], taint: false };
    if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: "white-url", host: "", tabIds: [], taint: false };
    if (f.srcOfficialOrWhite) return { action: MAIN_ACTION.SKIP, reason: "src-trusted", host: "", tabIds: [], taint: false };
    if (f.highRisk) {
      if (f.srcSpoof) {
        return { action: MAIN_ACTION.BLOCK, reason: "spoof", host: srcHost, tabIds, taint: true };
      }
      if (f.sinceNavMs && f.sinceNavMs <= f.autoWindowMs) {
        return { action: MAIN_ACTION.BLOCK, reason: "auto-window", host: srcHost || host, tabIds, taint: true };
      }
    }
    return { action: MAIN_ACTION.SKIP, reason: "unattributed", host: "", tabIds: [], taint: false };
  }

  // src/domain/download/index.js
  function createDownloadPolicy(opts) {
    const o = opts || {};
    return {
      gesture: createGestureModel(o),
      auth: createAuthModel(o),
      site: createSiteRegistry(o)
    };
  }

  // src/app/tabs/index.js
  var tabs_exports = {};
  __export(tabs_exports, {
    createAuthLifecycle: () => createAuthLifecycle,
    createStateCleanup: () => createStateCleanup
  });

  // src/app/tabs/auth-lifecycle.js
  function createAuthLifecycle(opts) {
    const PF = opts.PF;
    const onNavigate = opts.onNavigate;
    const onClose = opts.onClose;
    const onOpen = opts.onOpen;
    const tab = PF && PF.tabs;
    function install() {
      try {
        if (tab && tab.onUpdated && typeof onNavigate === "function") {
          tab.onUpdated.addListener(function(tabId, info) {
            if (info && info.status === "loading") onNavigate(tabId);
          });
        }
      } catch (e) {
      }
      try {
        if (tab && tab.onRemoved && typeof onClose === "function") {
          tab.onRemoved.addListener(function(tabId) {
            onClose(tabId);
          });
        }
      } catch (e) {
      }
      try {
        if (tab && tab.onCreated && typeof onOpen === "function") {
          tab.onCreated.addListener(function(t) {
            onOpen(t);
          });
        }
      } catch (e) {
      }
    }
    return { install };
  }

  // src/app/tabs/state-cleanup.js
  function createStateCleanup(opts) {
    const PF = opts.PF;
    const clearTab = opts.clearTab;
    const tab = PF && PF.tabs;
    function install() {
      try {
        if (tab && tab.onRemoved) {
          tab.onRemoved.addListener(function(tabId) {
            clearTab(tabId);
          });
        }
      } catch (e) {
      }
    }
    return { install };
  }

  // src/app/background/msg-schema.js
  var INBOUND = [
    { type: "SF_OPEN_TAB", dir: "in", async: true, domain: "tabs", handler: "tabs" },
    { type: "SF_CLOSE_RETURN", dir: "in", async: true, domain: "tabs", handler: "tabs" },
    { type: "SF_OPEN_OPTIONS_SECTION", dir: "in", async: true, domain: "tabs", handler: "tabs" },
    { type: "SF_FETCH_RESCUE", dir: "in", async: true, domain: "rescue", handler: "rescue" },
    { type: "sf-icp-verify", dir: "in", async: true, domain: "intel", handler: "intel" },
    { type: "sf-dl-blacklist", dir: "in", async: true, domain: "dl-blacklist", handler: "dl-blacklist" },
    { type: "sf-dl-bl-list", dir: "in", async: true, domain: "dl-blacklist", handler: "dl-blacklist" },
    { type: "sf-dl-bl-remove", dir: "in", async: true, domain: "dl-blacklist", handler: "dl-blacklist" },
    { type: "sf-dl-bl-clear", dir: "in", async: true, domain: "dl-blacklist", handler: "dl-blacklist" },
    { type: "sf-domain-age", dir: "in", async: true, domain: "intel", handler: "intel" },
    { type: "sf-detected", dir: "in", async: false, domain: "verdict", handler: "verdict" },
    { type: "sf-verdict", dir: "in", async: false, domain: "verdict", handler: "verdict" },
    { type: "sf-check-chain", dir: "in", async: true, domain: "verdict", handler: "verdict" },
    { type: "sf-clear-chain", dir: "in", async: false, domain: "verdict", handler: "verdict" },
    { type: "sf-release", dir: "in", async: false, domain: "verdict", handler: "verdict" },
    /* 2026-12-25：模板站 / 流量池灰名单（同域多品牌聚类；只记本机、仅 warn） */
    { type: "sf-brand-pool", dir: "in", async: true, domain: "verdict", handler: "verdict" },
    { type: "sf-leave", dir: "in", async: false, domain: "tabs", handler: "tabs" },
    { type: "sf-gesture", dir: "in", async: false, domain: "download", handler: "download" },
    { type: "sf-exe-deny", dir: "in", async: false, domain: "download", handler: "download" },
    /* 2026-12-14：暂停确认条 30 秒到点（用户没点任何按钮）→ 后台真的取消这条下载 */
    { type: "sf-exe-timeout", dir: "in", async: false, domain: "download", handler: "download" },
    { type: "sf-allow-download", dir: "in", async: true, domain: "download", handler: "download" },
    { type: "sf-record-blocked-download", dir: "in", async: false, domain: "download", handler: "download" },
    { type: "sf-learn-payload", dir: "in", async: true, domain: "download", handler: "download" },
    { type: "sf-probe-resolver", dir: "in", async: false, domain: "download", handler: "download" },
    { type: "sf-notify", dir: "in", async: false, domain: "notify", handler: "notify" },
    { type: "sf-intel-query", dir: "in", async: true, domain: "intel", handler: "intel" },
    { type: "sf-openphish-update", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-openphish-check", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-phishdestroy-update", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-phishdestroy-check", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-hagezi-update", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-hagezi-check", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-adlist-update", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-adlist-check", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-foxapi-lookup", dir: "in", async: true, domain: "intel", handler: "intel" },
    /* 2026-12-25：合作者官网名单手动强制更新（设置页「立即更新」；后台 200ms 后 alarm 执行） */
    { type: "sf-partner-update", dir: "in", async: true, domain: "intel", handler: "intel" },
    /* 2026-12-24：直接下载压缩包头部探测（后台 Range 读前 512 字节，回传原始字节给内容脚本） */
    { type: "sf-archive-probe", dir: "in", async: true, domain: "download", handler: "download" },
    { type: "SF_AUTO_CHECK_NOW", dir: "in", async: true, domain: "auto-update", handler: "auto-update" },
    { type: "SF_AUTO_CHECK_IF_DUE", dir: "in", async: true, domain: "auto-update", handler: "auto-update" },
    { type: "SF_AUTO_CLOUD_NOW", dir: "in", async: true, domain: "auto-update", handler: "auto-update" },
    { type: "SF_UPDATE_NOTIFY", dir: "in", async: true, domain: "auto-update", handler: "auto-update" },
    /* 2026-12-29：自动上报候选页入队（内容脚本 → 后台合并本地记录；不发送网络请求） */
    { type: "sf-auto-record", dir: "in", async: true, domain: "auto-report", handler: "auto-report" },
    /* 2026-12-29：设置页「自动上报（本地记录）」卡片：读统计 / 立即上报一次 / 清空本地记录 */
    { type: "sf-auto-stats", dir: "in", async: true, domain: "auto-report", handler: "auto-report" },
    { type: "sf-auto-run", dir: "in", async: true, domain: "auto-report", handler: "auto-report" },
    { type: "sf-auto-clear", dir: "in", async: true, domain: "auto-report", handler: "auto-report" }
  ];
  var OUTBOUND = [
    { type: "sf-cloud-lists-updated", dir: "out", domain: "cloud-lists" },
    { type: "sf-auto-dl-blocked", dir: "out", domain: "download" },
    { type: "sf-dl-checking", dir: "out", domain: "download" },
    { type: "sf-dl-taken-over", dir: "out", domain: "download" },
    { type: "sf-exe-confirm", dir: "out", domain: "download" },
    { type: "sf-dl-timeout-cancelled", dir: "out", domain: "download" },
    { type: "sf-allow-note", dir: "out", domain: "download" },
    { type: "sf-download-blocked", dir: "out", domain: "download" },
    { type: "sf-dl-ext-blocked", dir: "out", domain: "download" },
    { type: "sf-download-allow-failed", dir: "out", domain: "download" },
    { type: "sf-payload-learned", dir: "out", domain: "download" },
    { type: "sf-dl-learned", dir: "out", domain: "download" },
    { type: "sf-resolver-hit", dir: "out", domain: "download" },
    { type: "sf-held-resumed", dir: "out", domain: "download" },
    { type: "sf-held-dropped", dir: "out", domain: "download" },
    { type: "sf-held-timeout", dir: "out", domain: "download" },
    { type: "sf-openphish-updated", dir: "out", domain: "community" },
    { type: "sf-phishdestroy-updated", dir: "out", domain: "community" },
    { type: "sf-hagezi-updated", dir: "out", domain: "community" },
    { type: "sf-hagezi-progress", dir: "out", domain: "community" },
    { type: "sf-adlist-updated", dir: "out", domain: "community" },
    { type: "sf-adlist-progress", dir: "out", domain: "community" },
    /* 2026-12-25：合作者官网名单更新结果（成功 / 失败 / 跳过；手动强制结果必推） */
    { type: "sf-partner-updated", dir: "out", domain: "intel" },
    /* 2027-01-01 P2：二维码本地识别（后台 → 内容脚本：要图片视口矩形 / 回传解码结果） */
    { type: "sf-qr-rect", dir: "out", domain: "qr" },
    { type: "sf-qr-result", dir: "out", domain: "qr" }
  ];
  var ALL = INBOUND.concat(OUTBOUND);
  var BY_TYPE = (function() {
    const m = /* @__PURE__ */ Object.create(null);
    ALL.forEach(function(e) {
      if (m[e.type]) throw new Error("duplicate message type: " + e.type);
      m[e.type] = e;
    });
    return m;
  })();
  var HANDLERS = ["tabs", "rescue", "intel", "dl-blacklist", "verdict", "download", "notify", "community", "auto-update", "auto-report"];
  var BY_HANDLER = (function() {
    const m = /* @__PURE__ */ Object.create(null);
    HANDLERS.forEach(function(h) {
      m[h] = [];
    });
    INBOUND.forEach(function(e) {
      if (!m[e.handler]) throw new Error("unknown handler: " + e.handler);
      m[e.handler].push(e.type);
    });
    return m;
  })();
  var INBOUND_TYPES = INBOUND.map(function(e) {
    return e.type;
  });
  var OUTBOUND_TYPES = OUTBOUND.map(function(e) {
    return e.type;
  });

  // src/app/background/router.js
  function createMessageRouter(opts) {
    const o = opts || {};
    const routes = /* @__PURE__ */ new Map();
    function register(types, handler) {
      if (typeof handler !== "function") throw new Error("message handler must be a function");
      const list = Array.isArray(types) ? types : [types];
      list.forEach(function(t) {
        if (!BY_TYPE[t]) throw new Error("message type not in schema: " + t);
        if (!routes.has(t)) routes.set(t, []);
        routes.get(t).push(handler);
      });
    }
    function dispatch(msg, sender, sendResponse) {
      if (!msg || !msg.type) return false;
      const list = routes.get(msg.type);
      if (!list || !list.length) {
        if (typeof o.onUnknown === "function") o.onUnknown(String(msg.type));
        return false;
      }
      let keepOpen = false;
      for (let i = 0; i < list.length; i++) {
        try {
          if (list[i](msg, sender, sendResponse) === true) keepOpen = true;
        } catch (e) {
          try {
            console.error("[SilverFoxBlocker] message handler failed:", msg.type, e);
          } catch (_) {
          }
        }
      }
      return keepOpen;
    }
    function registeredTypes() {
      return Array.from(routes.keys()).sort();
    }
    return { register, dispatch, registeredTypes };
  }
  function createDebouncedBroadcast(send, waitMs, timer) {
    const t = timer || { id: null };
    let pending = null;
    const delay = Number(waitMs) > 0 ? Number(waitMs) : 300;
    return function(msg) {
      pending = msg;
      if (t.id) clearTimeout(t.id);
      t.id = setTimeout(function() {
        t.id = null;
        const m = pending;
        pending = null;
        if (m) {
          try {
            send(m);
          } catch (e) {
          }
        }
      }, delay);
    };
  }

  // src/domain/autoupdate/version.js
  function normTag(t) {
    return String(t || "").trim().replace(/^v/i, "");
  }
  function cmpVersion(remote, local) {
    const a = normTag(remote), b = normTag(local);
    if (!a || !b) return 0;
    if (a === b) return 0;
    const pa = a.split(/[.\-+]/), pb = b.split(/[.\-+]/);
    const n = Math.max(pa.length, pb.length);
    for (let i = 0; i < n; i++) {
      const x = pa[i] === void 0 ? "0" : pa[i];
      const y = pb[i] === void 0 ? "0" : pb[i];
      const nx = /^\d+$/.test(x) ? parseInt(x, 10) : NaN;
      const ny = /^\d+$/.test(y) ? parseInt(y, 10) : NaN;
      if (!isNaN(nx) && !isNaN(ny)) {
        if (nx !== ny) return nx > ny ? 1 : -1;
        continue;
      }
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }

  // src/domain/autoupdate/cloud.js
  var DOMAIN_KEYS = ["domains", "list", "data", "items", "all", "white", "black"];
  function extractDomains(json) {
    if (Array.isArray(json)) return json;
    if (json && typeof json === "object") {
      for (let i = 0; i < DOMAIN_KEYS.length; i++) {
        if (Array.isArray(json[DOMAIN_KEYS[i]])) return json[DOMAIN_KEYS[i]];
      }
      if (json.data && Array.isArray(json.data.domains)) return json.data.domains;
      return null;
    }
    if (typeof json === "string") return json.split(/[\r\n,]+/);
    return null;
  }
  function sameList(a, b) {
    const x = a || [], y = b || [];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  var CLOUD_VERSION_KEYS = ["version", "updatedAt", "updated_at", "publishedAt", "published_at", "distDate", "date", "at"];
  function _validYmd(y, m, d) {
    if (y < 2e3 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return "";
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return "";
    return String(y) + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
  }
  function cloudDateOf(value) {
    if (value == null) return "";
    if (typeof value === "number") {
      if (!isFinite(value) || value <= 0) return "";
      const dt2 = new Date(value > 1e12 ? value : value * 1e3);
      if (isNaN(dt2.getTime())) return "";
      return _validYmd(dt2.getFullYear(), dt2.getMonth() + 1, dt2.getDate());
    }
    const s = String(value).trim();
    if (!s) return "";
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    const t = Date.parse(s);
    if (isNaN(t)) return "";
    const dt = new Date(t);
    return _validYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  function cloudVersionOf(obj) {
    if (obj == null) return "";
    if (typeof obj === "number") {
      if (!isFinite(obj) || obj <= 0) return "";
      const dt = new Date(obj > 1e12 ? obj : obj * 1e3);
      return isNaN(dt.getTime()) ? "" : dt.toISOString();
    }
    if (typeof obj !== "object") {
      const s = String(obj).trim();
      if (!s) return "";
      let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
      m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
      if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
      const _t = Date.parse(s);
      if (!isNaN(_t)) return /^\d{4}-\d{2}-\d{2}T/.test(s) ? s : new Date(_t).toISOString();
      m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
      return m ? _validYmd(Number(m[1]), Number(m[2]), Number(m[3])) : "";
    }
    for (let i = 0; i < CLOUD_VERSION_KEYS.length; i++) {
      const k = CLOUD_VERSION_KEYS[i];
      if (obj[k] == null || obj[k] === "") continue;
      const d = cloudVersionOf(obj[k]);
      if (d) return d;
    }
    return "";
  }
  function cloudVersionTime(v) {
    if (v == null) return NaN;
    const s = String(v).trim();
    if (!s) return NaN;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s + "T00:00:00Z");
    const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (m) return Date.parse(m[1] + "-" + m[2] + "-" + m[3] + "T00:00:00Z");
    return Date.parse(s);
  }
  function cloudVersionOlder(a, b) {
    const ta = cloudVersionTime(a), tb = cloudVersionTime(b);
    return isFinite(ta) && isFinite(tb) && ta < tb;
  }
  function cloudStoredVersion(entry) {
    if (!entry || typeof entry !== "object") return "";
    const v = cloudVersionOf(entry.version);
    if (v) return v;
    return cloudDateOf(Number(entry.updated) || 0);
  }

  // src/domain/autoupdate/correct.js
  function normalizeCorrectSites(arr, normalizeSites) {
    const out = [];
    if (typeof normalizeSites !== "function") return out;
    if (!Array.isArray(arr)) return out;
    const seen = /* @__PURE__ */ Object.create(null);
    arr.forEach(function(x) {
      let domain = "", brands = [], product = "", sitesRaw = null;
      if (typeof x === "string") {
        const parts = x.split("|");
        domain = parts[0] || "";
        brands = String(parts[1] || "").split(/[\s,]+/);
      } else if (x && typeof x === "object") {
        domain = x.domain || x.d || "";
        product = x.product || x.p || "";
        const b = x.brands != null ? x.brands : x.b;
        brands = Array.isArray(b) ? b : String(b || "").split(/[\s,]+/);
        if (Array.isArray(x.sites) && x.sites.length) sitesRaw = x.sites;
      } else {
        return;
      }
      const sites = normalizeSites(sitesRaw || String(domain || "").trim());
      if (!sites || !sites.length) return;
      let primary = "";
      for (let i = 0; i < sites.length; i++) if (sites[i].kind === "host") {
        primary = sites[i].host;
        break;
      }
      if (!primary) primary = sites[0].host;
      const clean = brands.map(function(b) {
        return String(b == null ? "" : b).trim().toLowerCase();
      }).filter(function(b) {
        return b && b.length >= 2 && !/[*?\s]/.test(b);
      });
      if (!clean.length) return;
      const key = primary + "|" + clean.join(" ");
      if (seen[key]) return;
      seen[key] = 1;
      out.push({ product: String(product).slice(0, 60), brands: clean, domain: primary, sites });
    });
    return out;
  }

  // src/domain/autoupdate/sign.js
  function canonicalJson(value) {
    if (value === null || typeof value !== "object") {
      const s = JSON.stringify(value);
      return s === void 0 ? "null" : s;
    }
    if (Array.isArray(value)) {
      return "[" + value.map(function(x) {
        return canonicalJson(x === void 0 ? null : x);
      }).join(",") + "]";
    }
    const keys = Object.keys(value).filter(function(k) {
      return value[k] !== void 0;
    }).sort();
    return "{" + keys.map(function(k) {
      return JSON.stringify(k) + ":" + canonicalJson(value[k]);
    }).join(",") + "}";
  }
  function payloadOf(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
    const out = {};
    Object.keys(obj).forEach(function(k) {
      if (k !== "sig") out[k] = obj[k];
    });
    return out;
  }
  function sigOf(obj) {
    return obj && typeof obj === "object" && !Array.isArray(obj) && typeof obj.sig === "string" ? obj.sig : "";
  }
  function cloudSigMessage(obj) {
    return canonicalJson(payloadOf(obj));
  }

  // src/app/autoupdate/index.js
  var autoupdate_exports = {};
  __export(autoupdate_exports, {
    CLOUD_ALARM: () => CLOUD_ALARM,
    CLOUD_API: () => CLOUD_API,
    CLOUD_API_KEY: () => CLOUD_API_KEY,
    CLOUD_CLUSTER_API_TIMEOUT: () => CLOUD_CLUSTER_API_TIMEOUT,
    CLOUD_CLUSTER_KEY: () => CLOUD_CLUSTER_KEY,
    CLOUD_CLUSTER_MIRROR: () => CLOUD_CLUSTER_MIRROR,
    CLOUD_CLUSTER_MIRROR_TIMEOUT: () => CLOUD_CLUSTER_MIRROR_TIMEOUT,
    CLOUD_GRAY_API_TIMEOUT: () => CLOUD_GRAY_API_TIMEOUT,
    CLOUD_GRAY_KEY: () => CLOUD_GRAY_KEY,
    CLOUD_GRAY_MIRROR_TIMEOUT: () => CLOUD_GRAY_MIRROR_TIMEOUT,
    CLOUD_KEYS: () => CLOUD_KEYS,
    CLOUD_MIRROR: () => CLOUD_MIRROR,
    CLOUD_PERIOD: () => CLOUD_PERIOD,
    CLUSTER_PERIOD: () => CLUSTER_PERIOD,
    DUE_RATIO: () => DUE_RATIO,
    GRAY_PERIOD: () => GRAY_PERIOD,
    LAST_CLOUD_KEY: () => LAST_CLOUD_KEY,
    LAST_CLUSTER_KEY: () => LAST_CLUSTER_KEY,
    LAST_GRAY_KEY: () => LAST_GRAY_KEY,
    LAST_VER_KEY: () => LAST_VER_KEY,
    NOTIFIED_VER_KEY: () => NOTIFIED_VER_KEY,
    NOTIFY_UPDATE_KEY: () => NOTIFY_UPDATE_KEY,
    RELEASE_API: () => RELEASE_API,
    UPDATE_KEY: () => UPDATE_KEY,
    VER_ALARM: () => VER_ALARM,
    VER_AUTO_KEYS: () => VER_AUTO_KEYS,
    VER_NOTIFY_KEYS: () => VER_NOTIFY_KEYS,
    VER_PERIOD: () => VER_PERIOD,
    createBadge: () => createBadge,
    createCheck: () => createCheck,
    createCloudSync: () => createCloudSync,
    createClusterSync: () => createClusterSync,
    createFetchJson: () => createFetchJson,
    createFlags: () => createFlags,
    createGraySync: () => createGraySync,
    createNotify: () => createNotify
  });

  // src/app/autoupdate/config.js
  var VER_ALARM = "sfAutoCheckUpdateAlarm";
  var CLOUD_ALARM = "sfAutoCloudSyncAlarm";
  var VER_PERIOD = 360;
  var CLOUD_PERIOD = 1440;
  var UPDATE_KEY = "sfAutoUpdate";
  var LAST_VER_KEY = "sfAutoLastRunVer";
  var LAST_CLOUD_KEY = "sfAutoLastRunCloud";
  var DUE_RATIO = 0.9;
  var RELEASE_API = "https://api.github.com/repos/bbjj12345/SilverFoxBlocker/releases/latest";
  var CLOUD_API = "https://api.silverfoxblocker.dpdns.org/list";
  var CLOUD_API_KEY = "R6fNcSm^$Z5d6s";
  var CLOUD_KEYS = {
    white: "sfCloudWhite",
    black: "sfCloudBlack",
    correct: "sfCloudCorrect",
    exception: "sfCloudException",
    meta: "sfCloudListMeta"
  };
  var CLOUD_GRAY_KEY = "sfCloudGray";
  var LAST_GRAY_KEY = "sfAutoLastRunGray";
  var GRAY_PERIOD = 1440;
  var CLOUD_GRAY_API_TIMEOUT = 8e3;
  var CLOUD_GRAY_MIRROR_TIMEOUT = 6e3;
  var CLOUD_CLUSTER_KEY = "sfCloudCluster";
  var LAST_CLUSTER_KEY = "sfAutoLastRunCluster";
  var CLUSTER_PERIOD = 1440;
  var CLOUD_CLUSTER_API_TIMEOUT = 8e3;
  var CLOUD_CLUSTER_MIRROR_TIMEOUT = 6e3;
  var CLOUD_CLUSTER_MIRROR = {
    repo: "bbjj12345/SilverFoxBlocker",
    branch: "main",
    dir: "Cloud",
    file: "cluster-snapshot.json.enc",
    giteeBase: "https://gitee.com/bbjj12345/SilverFoxBlocker/raw/main/Cloud/",
    proxies: [
      { name: "gh-proxy.com", prefix: "https://gh-proxy.com/" },
      { name: "ghfast.top", prefix: "https://ghfast.top/" },
      { name: "ghproxy.net", prefix: "https://ghproxy.net/" },
      { name: "ghfile.geekertao.top", prefix: "https://ghfile.geekertao.top/" },
      { name: "gh.geekertao.top", prefix: "https://gh.geekertao.top/" },
      { name: "ghproxy.cc", prefix: "https://ghproxy.cc/" }
    ],
    encryptPass: "aYGJ_rskoMvjXBjKCqQDqTjKMjMRNyH-",
    encryptTag: "sfenc1"
  };
  var CLOUD_MIRROR = {
    repo: "bbjj12345/SilverFoxBlocker",
    branch: "main",
    dir: "Cloud",
    file: "graylist.json.enc",
    giteeBase: "https://gitee.com/bbjj12345/SilverFoxBlocker/raw/main/Cloud/",
    proxies: [
      { name: "gh-proxy.com", prefix: "https://gh-proxy.com/" },
      { name: "ghfast.top", prefix: "https://ghfast.top/" },
      { name: "ghproxy.net", prefix: "https://ghproxy.net/" },
      { name: "ghfile.geekertao.top", prefix: "https://ghfile.geekertao.top/" },
      { name: "gh.geekertao.top", prefix: "https://gh.geekertao.top/" },
      { name: "ghproxy.cc", prefix: "https://ghproxy.cc/" }
    ],
    encryptPass: "aYGJ_rskoMvjXBjKCqQDqTjKMjMRNyH-",
    encryptTag: "sfenc1"
  };
  var VER_AUTO_KEYS = { github: "autoCheckGithub", edge: "autoCheckEdge", chrome: "autoCheckChrome" };
  var VER_NOTIFY_KEYS = { github: "notifyGithub", edge: "notifyEdge", chrome: "notifyChrome" };
  var NOTIFY_UPDATE_KEY = "notifyOnUpdate";
  var NOTIFIED_VER_KEY = "sfNotifiedVersion";

  // src/app/autoupdate/ports.js
  function createFlags(storage, opts) {
    const o = opts || {};
    const now = o.now || function() {
      return Date.now();
    };
    const ratio = o.ratio == null ? 0.9 : Number(o.ratio);
    function read(cb) {
      try {
        storage.sync.get({
          autoCheckGithub: false,
          autoCheckEdge: false,
          autoCheckChrome: false,
          autoCloudUpdate: true
        }, function(s) {
          s = s || {};
          cb({
            autoVer: {
              github: s.autoCheckGithub === true,
              edge: s.autoCheckEdge === true,
              chrome: s.autoCheckChrome === true
            },
            autoCloud: s.autoCloudUpdate !== false
          });
        });
      } catch (e) {
        cb({ autoVer: { github: false, edge: false, chrome: false }, autoCloud: true });
      }
    }
    function lastRun(key) {
      return new Promise(function(resolve) {
        try {
          storage.local.get({ [key]: 0 }, function(s) {
            resolve(Number(s && s[key]) || 0);
          });
        } catch (e) {
          resolve(0);
        }
      });
    }
    function markRun(key) {
      try {
        storage.local.set({ [key]: now() });
      } catch (e) {
      }
    }
    async function due(key, periodMin) {
      const last = await lastRun(key);
      if (!last) return true;
      return now() - last >= periodMin * 6e4 * ratio;
    }
    return { read, lastRun, markRun, due };
  }
  function createFetchJson(deps) {
    const d = deps || {};
    const doFetch = d.fetch;
    const AC = d.AbortController;
    const setTimer = d.setTimeout;
    const clearTimer = d.clearTimeout;
    return async function fetchJson(url, opts, ms) {
      const ctrl = new AC();
      const timer = setTimer(function() {
        try {
          ctrl.abort();
        } catch (e) {
        }
      }, ms || 12e3);
      try {
        const res = await doFetch(url, Object.assign({ cache: "no-store", signal: ctrl.signal }, opts || {}));
        if (!res.ok) throw new Error("HTTP " + res.status);
        const text = await res.text();
        let out;
        try {
          out = JSON.parse(text);
        } catch (e) {
          throw new Error("返回的不是合法 JSON");
        }
        if (out && (typeof out === "object" || typeof out === "function")) {
          try {
            Object.defineProperty(out, "__sfMeta", {
              value: { status: res.status, headers: res.headers || null },
              enumerable: false,
              configurable: true
            });
          } catch (e) {
          }
        }
        return out;
      } finally {
        clearTimer(timer);
      }
    };
  }

  // src/app/autoupdate/badge.js
  function createBadge(port) {
    const p = port || {};
    const action = p.action;
    const runtime = p.runtime;
    const storage = p.storage;
    const t = p.t || function(zh) {
      return zh;
    };
    const normTag2 = p.normTag;
    const cmpVersion2 = p.cmpVersion;
    const UPDATE_KEY2 = p.UPDATE_KEY;
    function manifestVersion() {
      try {
        return (runtime.getManifest() || {}).version || "";
      } catch (e) {
        return "";
      }
    }
    function apply(latest, local) {
      try {
        if (!action) return false;
        const tag = normTag2(latest);
        let cur = normTag2(local);
        if (!cur) {
          try {
            cur = normTag2(manifestVersion());
          } catch (e) {
            cur = "";
          }
        }
        const newer = !!tag && cmpVersion2(tag, cur) > 0;
        action.setBadgeText({ text: newer ? t("新", "NEW") : "" });
        if (newer) action.setBadgeBackgroundColor({ color: "#e5484d" });
        action.setTitle({ title: newer ? t(
          "SilverFoxBlocker：发现新版本 v" + tag + "（当前 v" + cur + "）",
          "SilverFoxBlocker: v" + tag + " is available (you have v" + cur + ")"
        ) : "SilverFoxBlocker" });
        return newer;
      } catch (e) {
        return false;
      }
    }
    function restore() {
      try {
        const cur = manifestVersion();
        storage.local.get({ [UPDATE_KEY2]: null }, function(o) {
          const info = o && o[UPDATE_KEY2];
          apply(info && info.latest ? info.latest : "", cur);
        });
      } catch (e) {
      }
    }
    return { apply, restore };
  }

  // src/app/autoupdate/notify.js
  function createNotify(port) {
    const p = port || {};
    const notifications = p.notifications;
    const storage = p.storage;
    const runtime = p.runtime;
    const tabs = p.tabs;
    const t = p.t || function(zh) {
      return zh;
    };
    const normTag2 = p.normTag;
    const cmpVersion2 = p.cmpVersion;
    const UPDATE_KEY2 = p.NOTIFY_UPDATE_KEY;
    const NOTIFIED_KEY = p.NOTIFIED_VER_KEY;
    const NID_PREFIX = p.NID_PREFIX || "sf-upd-";
    const log = p.log || function() {
    };
    function manifestVersion() {
      try {
        return (runtime.getManifest() || {}).version || "";
      } catch (e) {
        return "";
      }
    }
    function fire(latest, local, notifyKey) {
      try {
        const tag = normTag2(latest);
        let cur = normTag2(local);
        if (!cur) {
          try {
            cur = normTag2(manifestVersion());
          } catch (e) {
            cur = "";
          }
        }
        if (!tag || cmpVersion2(tag, cur) <= 0) return;
        const switchKey = notifyKey || UPDATE_KEY2;
        storage.sync.get({ [switchKey]: false }, function(s) {
          if (!s || s[UPDATE_KEY2] !== true) return;
          storage.local.get({ [NOTIFIED_KEY]: "" }, function(o) {
            if (o && normTag2(o[NOTIFIED_KEY]) === tag) return;
            try {
              if (!(notifications && notifications.create)) return;
              notifications.create(NID_PREFIX + tag, {
                type: "basic",
                iconUrl: runtime.getURL("icons/icon128.png"),
                title: t("SilverFoxBlocker 有新版本 v" + tag, "SilverFoxBlocker v" + tag + " is available"),
                message: t(
                  "当前 v" + cur + "，点此打开「关于」页的更新入口（GitHub / Gitee / 蓝奏云）。",
                  "You have v" + cur + ". Click to open the update links on the About page (GitHub / Gitee / Lanzou)."
                ),
                priority: 1,
                requireInteraction: false,
                buttons: [{ title: t("查看更新", "View update") }]
              }, function() {
                void runtime.lastError;
              });
              storage.local.set({ [NOTIFIED_KEY]: tag });
              log("[SilverFoxBlocker][更新通知] 已弹出系统通知：v" + tag);
            } catch (e) {
            }
          });
        });
      } catch (e) {
      }
    }
    function fireStore(local, channel, notifyKey) {
      try {
        let cur = normTag2(local);
        if (!cur) {
          try {
            cur = normTag2(manifestVersion());
          } catch (e) {
            cur = "";
          }
        }
        if (!cur) return;
        const switchKey = notifyKey || UPDATE_KEY2;
        const ch = channel || "store";
        storage.sync.get({ [switchKey]: false }, function(s) {
          if (!s || s[switchKey] !== true) return;
          storage.local.get({ [NOTIFIED_KEY]: "" }, function(o) {
            const key = "store-" + ch + "-" + cur;
            if (o && String(o[NOTIFIED_KEY] || "") === key) return;
            try {
              if (!(notifications && notifications.create)) return;
              notifications.create(NID_PREFIX + key, {
                type: "basic",
                iconUrl: runtime.getURL("icons/icon128.png"),
                title: t("SilverFoxBlocker：商店里已有新版本", "SilverFoxBlocker: a newer version is on the store"),
                message: t(
                  "当前 v" + cur + "。浏览器的扩展商店会自行下载并安装更新，无需手动操作；也可以点此打开「关于」页查看。",
                  "You have v" + cur + ". The browser store downloads and installs the update by itself — no action needed. Click to open the About page."
                ),
                priority: 1,
                requireInteraction: false,
                buttons: [{ title: t("查看更新", "View update") }]
              }, function() {
                void runtime.lastError;
              });
              storage.local.set({ [NOTIFIED_KEY]: key });
              log("[SilverFoxBlocker][更新通知] 已弹出商店更新通知：v" + cur);
            } catch (e) {
            }
          });
        });
      } catch (e) {
      }
    }
    function open(nid) {
      if (!nid || nid.indexOf(NID_PREFIX) !== 0) return;
      try {
        notifications.clear(nid, function() {
          void runtime.lastError;
        });
      } catch (e) {
      }
      try {
        tabs.create({ url: runtime.getURL("ui/options.html#sec=about&hl=ver"), active: true });
      } catch (e) {
        try {
          runtime.openOptionsPage();
        } catch (e2) {
        }
      }
    }
    return { fire, fireStore, open };
  }

  // src/app/autoupdate/check.js
  function createCheck(port) {
    const p = port || {};
    const flags = p.flags;
    const fetchJson = p.fetchJson;
    const releaseApi = p.releaseApi;
    const headers = p.headers || { "Accept": "application/vnd.github+json" };
    const timeoutMs = p.timeoutMs || 12e3;
    const UPDATE_KEY2 = p.UPDATE_KEY;
    const LAST_VER_KEY2 = p.LAST_VER_KEY;
    const storage = p.storage;
    const runtime = p.runtime;
    const normTag2 = p.normTag;
    const cmpVersion2 = p.cmpVersion;
    const badge = p.badge;
    const notify = p.notify;
    const storeCheck = p.storeCheck || null;
    const channel = p.channel || function() {
      return "github";
    };
    const notifyKeys = p.notifyKeys || { github: "notifyGithub", edge: "notifyEdge", chrome: "notifyChrome" };
    const log = p.log || function() {
    };
    const warn = p.warn || function() {
    };
    let inFlight = null;
    function readFlag() {
      return new Promise(function(r) {
        flags.read(function(f) {
          r(f || {});
        });
      });
    }
    function record(latest, local, afterWrite, notifyKey) {
      const tag = normTag2(latest);
      let cur = normTag2(local);
      if (!cur) {
        try {
          cur = normTag2(manifestVersion());
        } catch (e) {
          cur = "";
        }
      }
      const newer = !!tag && cmpVersion2(tag, cur) > 0;
      try {
        storage.local.set({ [UPDATE_KEY2]: { at: p.now ? p.now() : Date.now(), latest: tag, local: cur, newer } });
      } catch (e) {
      }
      if (typeof afterWrite === "function") {
        try {
          afterWrite();
        } catch (e) {
        }
      }
      badge.apply(tag, cur);
      notify.fire(tag, cur, notifyKey || notifyKeys.github);
      return { tag, cur, newer };
    }
    function manifestVersion() {
      try {
        return (runtime.getManifest() || {}).version || "";
      } catch (e) {
        return "";
      }
    }
    async function onceStore(ch, notifyKey) {
      let local = "";
      try {
        local = String((runtime.getManifest() || {}).version || "");
      } catch (e) {
      }
      let status = "";
      try {
        status = await storeCheck.check();
      } catch (e) {
        status = "error";
      }
      if (status === "update_available") {
        try {
          storage.local.set({ [UPDATE_KEY2]: { at: p.now ? p.now() : Date.now(), latest: "", local: normTag2(local), newer: true, channel: ch } });
        } catch (e) {
        }
        flags.markRun(LAST_VER_KEY2);
        badge.restore();
        if (typeof notify.fireStore === "function") notify.fireStore(normTag2(local), ch, notifyKey);
        log("[SilverFoxBlocker][自动检查更新] " + ch + " 商店版：商店已有新版本（当前 v" + local + "）");
        return { ok: true, store: status, newer: true };
      }
      if (status === "no_update") {
        try {
          storage.local.set({ [UPDATE_KEY2]: { at: p.now ? p.now() : Date.now(), latest: "", local: normTag2(local), newer: false, channel: ch } });
        } catch (e) {
        }
        flags.markRun(LAST_VER_KEY2);
        badge.restore();
        return { ok: true, store: status, newer: false };
      }
      warn("[SilverFoxBlocker][自动检查更新] 商店查询未得到结论：", status || "unknown");
      return { ok: false, store: status || "unknown", error: status || "unknown" };
    }
    async function once() {
      const flagsNow = await readFlag();
      const ch = channel();
      const autoVer = (flagsNow.autoVer || {})[ch] === true;
      if (!autoVer) {
        badge.restore();
        return { skipped: "off", channel: ch };
      }
      const notifyKey = notifyKeys[ch] || notifyKeys.github;
      if (ch !== "github") {
        if (!storeCheck) return { ok: false, channel: ch, error: "no-store-check" };
        return onceStore(ch, notifyKey);
      }
      let json = null;
      try {
        json = await fetchJson(releaseApi, { headers }, timeoutMs);
      } catch (e) {
        warn("[SilverFoxBlocker][自动检查更新] 查询失败：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
      const latest = normTag2(json && (json.tag_name || json.name) || "");
      if (!latest) return { ok: false, error: "响应里没有版本号" };
      let local = "";
      try {
        local = String((runtime.getManifest() || {}).version || "");
      } catch (e) {
      }
      const rec = record(latest, local, function() {
        flags.markRun(LAST_VER_KEY2);
      }, notifyKey);
      log("[SilverFoxBlocker][自动检查更新] 最新 v" + rec.tag + "，当前 v" + rec.cur + (rec.newer ? "（有新版本）" : "（已是最新）"));
      return { ok: true, latest: rec.tag, local: rec.cur, newer: rec.newer };
    }
    async function run(force) {
      if (inFlight) {
        badge.restore();
        return { skipped: "busy" };
      }
      if (!force && !await flags.due(LAST_VER_KEY2, p.verPeriod)) {
        badge.restore();
        return { skipped: "not-due" };
      }
      inFlight = once();
      try {
        return await inFlight;
      } finally {
        inFlight = null;
      }
    }
    return { once, run, record, isBusy: function() {
      return !!inFlight;
    } };
  }

  // src/app/autoupdate/cloud.js
  function createCloudSync(port) {
    const p = port || {};
    const flags = p.flags;
    const fetchJson = p.fetchJson;
    const storage = p.storage;
    const runtime = p.runtime;
    const CLOUD_KEYS2 = p.CLOUD_KEYS;
    const CLOUD_API2 = p.CLOUD_API;
    const CLOUD_API_KEY2 = p.CLOUD_API_KEY;
    const LAST_CLOUD_KEY2 = p.LAST_CLOUD_KEY;
    const cloudPeriod = p.cloudPeriod;
    const extractDomains2 = p.extractDomains;
    const sameList2 = p.sameList;
    const sanitize = p.sanitize;
    const normCorrect = p.normCorrect;
    const cloudVersionOf2 = p.cloudVersionOf || function() {
      return "";
    };
    const cloudStoredVersion2 = p.cloudStoredVersion || function() {
      return "";
    };
    const cloudVersionOlder2 = p.cloudVersionOlder || function(a, b) {
      return !!a && !!b && String(a) < String(b);
    };
    const log = p.log || function() {
    };
    const warn = p.warn || function() {
    };
    const now = p.now || function() {
      return Date.now();
    };
    const verifySig = p.verifySig;
    let inFlight = null;
    async function assertSigned(label, obj) {
      if (typeof verifySig !== "function") throw new Error(label + "：缺少签名校验端口");
      let ok = false;
      try {
        ok = await verifySig(obj);
      } catch (e) {
        ok = false;
      }
      if (!ok) throw new Error(label + "：云端载荷签名缺失或无效，已拒绝写入");
    }
    function respHeader(json, name) {
      try {
        const meta = json && json.__sfMeta;
        const h = meta && meta.headers;
        return h && typeof h.get === "function" ? h.get(name) : null;
      } catch (e) {
        return null;
      }
    }
    function newerVersion(a, b) {
      if (!a) return b || "";
      if (!b) return a;
      return cloudVersionOlder2(a, b) ? b : a;
    }
    function contentSig(parts) {
      const rows = [];
      (parts || []).forEach(function(p2) {
        if (!p2) return;
        if (Array.isArray(p2)) {
          p2.map(function(x) {
            return typeof x === "string" ? x : JSON.stringify(x);
          }).sort().forEach(function(x) {
            rows.push(x);
          });
        } else {
          rows.push(String(p2));
        }
      });
      rows.sort();
      const str = rows.join("\n");
      let h1 = 2166136261 >>> 0, h2 = 2654435769 >>> 0;
      for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        h1 ^= c;
        h1 = Math.imul(h1, 16777619) >>> 0;
        h2 = Math.imul(h2 ^ c, 2246822507) + i >>> 0;
      }
      return ("00000000" + h1.toString(16)).slice(-8) + ("00000000" + h2.toString(16)).slice(-8);
    }
    function sameVersion(a, b) {
      return !!a && !!b && !cloudVersionOlder2(a, b) && !cloudVersionOlder2(b, a);
    }
    function excOldNormList(list) {
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      const src = Array.isArray(list) ? list : [];
      for (let i = 0; i < src.length; i++) {
        const v = String(src[i] == null ? "" : src[i]).replace(/^www\./i, "");
        if (!seen.has(v)) {
          seen.add(v);
          out.push(v);
        }
      }
      return out;
    }
    function excOldHashOf(white) {
      return contentSig([white.list, excOldNormList(white.exceptions), white.correct]);
    }
    function hasWwwException(white) {
      const list = white && white.exceptions || [];
      for (let i = 0; i < list.length; i++) if (/^www\./i.test(String(list[i]))) return true;
      return false;
    }
    function resyncNeeded() {
      return new Promise(function(resolve) {
        try {
          storage.local.get({ [CLOUD_KEYS2.meta]: {} }, function(cur) {
            const m = cur && cur[CLOUD_KEYS2.meta] || {};
            resolve(m.excNorm !== 2);
          });
        } catch (e) {
          resolve(false);
        }
      });
    }
    async function pull(type) {
      const isWhite = type === "white";
      const name = isWhite ? "白名单" : "黑名单";
      const url = CLOUD_API2 + "?type=" + (isWhite ? "white" : "black") + "&_=" + now();
      const json = await fetchJson(url, { headers: { "X-API-Key": CLOUD_API_KEY2 } }, 15e3);
      if (String(respHeader(json, "X-Data-Stale") || "") === "1") {
        throw new Error(name + "：服务端返回旧缓存副本（X-Data-Stale），已拒绝写入");
      }
      await assertSigned(name, json);
      const listVersion = newerVersion(
        newerVersion(cloudVersionOf2(json), cloudVersionOf2(respHeader(json, "X-List-Version"))),
        cloudVersionOf2(respHeader(json, "Last-Modified"))
      );
      const raws = extractDomains2(json);
      if (!raws) throw new Error(name + "：返回的结构无法识别（找不到域名数组）");
      const r = sanitize(raws, isWhite ? "cloudWhite" : "cloudBlack");
      if (raws.length && !r.list.length) {
        throw new Error(name + "：" + r.dropped.length + " 条全部无效，已中止本轮同步");
      }
      r.correct = isWhite ? normCorrect(json && json.correct_sites) : [];
      const excRes = isWhite ? sanitize(json && Array.isArray(json.exceptions) ? json.exceptions : [], "cloudException") : { list: [], dropped: [], wild: [] };
      r.exceptions = excRes.list || [];
      r.source = "云端接口";
      r.version = listVersion;
      return r;
    }
    function versionReject(label, candVer, prevVer) {
      if (!prevVer) return "";
      if (!candVer) {
        return label + "：名单缺少分发日期，无法确认不早于上次更新的 " + prevVer + "，已拒绝写入";
      }
      if (cloudVersionOlder2(candVer, prevVer)) {
        return label + "：名单分发日期 " + candVer + " 早于上次更新的 " + prevVer + "，已拒绝写入";
      }
      return "";
    }
    function readFlag() {
      return new Promise(function(r) {
        flags.read(function(f) {
          r(!!(f && f.autoCloud));
        });
      });
    }
    async function syncInner(force) {
      const enabled = await readFlag();
      if (!enabled && !force) return { skipped: "off" };
      let lists;
      try {
        lists = await Promise.all([pull("white"), pull("black")]);
      } catch (e) {
        warn("[SilverFoxBlocker][自动更新] 本轮跳过：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
      const white = lists[0], black = lists[1];
      try {
        const cur = await new Promise(function(resolve) {
          storage.local.get({
            [CLOUD_KEYS2.white]: [],
            [CLOUD_KEYS2.black]: [],
            [CLOUD_KEYS2.correct]: [],
            [CLOUD_KEYS2.exception]: [],
            [CLOUD_KEYS2.meta]: {}
          }, resolve);
        });
        const prevMeta = cur[CLOUD_KEYS2.meta] || {};
        const prevWhiteVer = cloudStoredVersion2(prevMeta.white);
        const prevBlackVer = cloudStoredVersion2(prevMeta.black);
        const tooOld = versionReject("白名单", white.version, prevWhiteVer) || versionReject("黑名单", black.version, prevBlackVer);
        if (tooOld) {
          warn("[SilverFoxBlocker][自动更新] " + tooOld);
          return { ok: false, error: tooOld, rejected: "older" };
        }
        const whiteHash = contentSig([white.list, white.exceptions, white.correct]);
        const blackHash = contentSig([black.list]);
        const prevWhiteHash = prevMeta.white && prevMeta.white.hash;
        const prevBlackHash = prevMeta.black && prevMeta.black.hash;
        const conflict = function(label, candHash, prevHash, candVer, prevVer) {
          if (prevHash && candHash !== prevHash && sameVersion(candVer, prevVer)) {
            return label + "：同一时间戳 " + candVer + " 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入";
          }
          return "";
        };
        const excRepairW = hasWwwException(white) && !!prevWhiteHash && excOldHashOf(white) === prevWhiteHash;
        const conflictMsg = (excRepairW ? "" : conflict("白名单", whiteHash, prevWhiteHash, white.version, prevWhiteVer)) || conflict("黑名单", blackHash, prevBlackHash, black.version, prevBlackVer);
        if (conflictMsg) {
          warn("[SilverFoxBlocker][自动更新] " + conflictMsg);
          return { ok: false, error: conflictMsg, rejected: "conflict" };
        }
        const diff = function(prev, next) {
          const ps = new Set(prev || []), ns = new Set(next);
          return {
            added: next.filter(function(d) {
              return !ps.has(d);
            }).length,
            removed: (prev || []).filter(function(d) {
              return !ns.has(d);
            }).length
          };
        };
        const sameW = sameList2(cur[CLOUD_KEYS2.white], white.list);
        const sameB = sameList2(cur[CLOUD_KEYS2.black], black.list);
        const sameC = JSON.stringify(cur[CLOUD_KEYS2.correct] || []) === JSON.stringify(white.correct || []);
        const sameE = JSON.stringify(cur[CLOUD_KEYS2.exception] || []) === JSON.stringify(white.exceptions || []);
        const dw = diff(cur[CLOUD_KEYS2.white], white.list);
        const db = diff(cur[CLOUD_KEYS2.black], black.list);
        const stamp = now();
        const meta = Object.assign({}, cur[CLOUD_KEYS2.meta] || {});
        meta.white = {
          updated: stamp,
          count: white.list.length,
          pulled: white.list.length + white.dropped.length,
          added: dw.added,
          removed: dw.removed,
          wild: white.wild.length,
          dropped: white.dropped.length,
          paths: white.paths || 0,
          drops: white.dropped.slice(0, 40),
          correct: (white.correct || []).length,
          exceptions: (white.exceptions || []).length,
          source: white.source || "云端接口",
          // 2026-12-16：记录本次写入所依据的名单分发日期（YYYY-MM-DD）
          version: white.version || "",
          // 2026-12-17：内容指纹（同时间戳防覆盖）
          hash: whiteHash,
          auto: true
        };
        meta.black = {
          updated: stamp,
          count: black.list.length,
          pulled: black.list.length + black.dropped.length,
          added: db.added,
          removed: db.removed,
          wild: black.wild.length,
          dropped: black.dropped.length,
          paths: black.paths || 0,
          drops: black.dropped.slice(0, 40),
          source: black.source || "云端接口",
          // 2026-12-16：同上
          version: black.version || "",
          // 2026-12-17：同上
          hash: blackHash,
          auto: true
        };
        meta.excNorm = 2;
        meta.dist = white.version && black.version ? white.version > black.version ? white.version : black.version : white.version || black.version || prevMeta.dist || "";
        const payload = { [CLOUD_KEYS2.meta]: meta };
        if (!sameW) payload[CLOUD_KEYS2.white] = white.list;
        if (!sameC) payload[CLOUD_KEYS2.correct] = white.correct || [];
        if (!sameE) payload[CLOUD_KEYS2.exception] = white.exceptions || [];
        if (!sameB) payload[CLOUD_KEYS2.black] = black.list;
        await new Promise(function(resolve) {
          storage.local.set(payload, resolve);
        });
        if (runtime.lastError) throw new Error(runtime.lastError.message || "写入失败");
        flags.markRun(LAST_CLOUD_KEY2);
        log("[SilverFoxBlocker][自动更新] 已同步：黑 " + black.list.length + " 条（新增 " + db.added + " / 移除 " + db.removed + "），白 " + white.list.length + " 条（新增 " + dw.added + " / 移除 " + dw.removed + "），官网映射 " + (white.correct || []).length + " 条" + (meta.dist ? "，名单日期 " + meta.dist : ""));
        return { ok: true, white: white.list.length, black: black.list.length, version: meta.dist || "" };
      } catch (e) {
        warn("[SilverFoxBlocker][自动更新] 写入失败：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
    }
    async function run(force) {
      if (inFlight) return { skipped: "busy" };
      if (!force && !await flags.due(LAST_CLOUD_KEY2, cloudPeriod) && !await resyncNeeded()) {
        return { skipped: "not-due" };
      }
      inFlight = syncInner(force);
      try {
        return await inFlight;
      } finally {
        inFlight = null;
      }
    }
    return { pull, run, isBusy: function() {
      return !!inFlight;
    } };
  }

  // src/app/autoupdate/gray.js
  function cleanDomains(arr) {
    const out = [];
    const seen = /* @__PURE__ */ Object.create(null);
    const list = Array.isArray(arr) ? arr : [];
    for (let i = 0; i < list.length; i++) {
      let d = String(list[i] == null ? "" : list[i]).trim().toLowerCase();
      if (!d) continue;
      d = d.replace(/^https?:\/\//, "").split("/")[0].split("?")[0].split("#")[0].replace(/:\d+$/, "");
      d = d.replace(/^\.+/, "").replace(/\.+$/, "");
      if (!d || d.indexOf(" ") !== -1 || d.length > 253) continue;
      if (!/^[a-z0-9.-]+$/.test(d) || d.indexOf("..") !== -1) continue;
      if (seen[d]) continue;
      seen[d] = 1;
      out.push(d);
    }
    return out;
  }
  function createGraySync(port) {
    const p = port || {};
    const flags = p.flags;
    const fetchJson = p.fetchJson;
    const storage = p.storage;
    const runtime = p.runtime;
    const decryptSnapshot = p.decryptSnapshot;
    const CLOUD_API2 = p.CLOUD_API;
    const CLOUD_API_KEY2 = p.CLOUD_API_KEY;
    const CLOUD_KEY = p.CLOUD_KEY;
    const LAST_KEY = p.LAST_KEY;
    const period = p.grayPeriod;
    const mirror = p.mirror || {};
    const apiTimeout = p.apiTimeout || 8e3;
    const mirrorTimeout = p.mirrorTimeout || 6e3;
    const cloudVersionOfFn = p.cloudVersionOf || cloudVersionOf;
    const cloudStoredVersionFn = p.cloudStoredVersion || cloudStoredVersion;
    const cloudVersionOlderFn = p.cloudVersionOlder || cloudVersionOlder;
    const log = p.log || function() {
    };
    const warn = p.warn || function() {
    };
    const now = p.now || function() {
      return Date.now();
    };
    const verifySig = p.verifySig;
    let inFlight = null;
    async function assertSigned(label, obj) {
      if (typeof verifySig !== "function") throw new Error(label + "：缺少签名校验端口");
      let ok = false;
      try {
        ok = await verifySig(obj);
      } catch (e) {
        ok = false;
      }
      if (!ok) throw new Error(label + "：云端载荷签名缺失或无效，已拒绝写入");
    }
    function respHeader(json, name) {
      try {
        const meta = json && json.__sfMeta;
        const h = meta && meta.headers;
        return h && typeof h.get === "function" ? h.get(name) : null;
      } catch (e) {
        return null;
      }
    }
    function newer(a, b) {
      if (!a) return b || "";
      if (!b) return a;
      return cloudVersionOlderFn(a, b) ? b : a;
    }
    function mirrorCandidates() {
      const repo = mirror.repo || "";
      const branch = mirror.branch || "main";
      const dir = mirror.dir || "Cloud";
      const file = mirror.file || "graylist.json.enc";
      const raw = "https://raw.githubusercontent.com/" + repo + "/" + branch + "/" + dir + "/" + file;
      const out = [{ name: "GitHub 镜像", url: raw + "?_=" + now() }];
      const proxies = Array.isArray(mirror.proxies) ? mirror.proxies : [];
      for (let i = 0; i < proxies.length; i++) {
        out.push({ name: proxies[i].name + " 代理", url: proxies[i].prefix + raw });
      }
      if (mirror.giteeBase) {
        out.push({ name: "Gitee 镜像", url: mirror.giteeBase + file + "?_=" + now() });
      }
      return out;
    }
    async function pullApi() {
      const url = CLOUD_API2 + "?type=gray&_=" + now();
      const json = await fetchJson(url, { headers: { "X-API-Key": CLOUD_API_KEY2 } }, apiTimeout);
      if (String(respHeader(json, "X-Data-Stale") || "") === "1") {
        throw new Error("服务端返回旧缓存副本（X-Data-Stale），已拒绝写入");
      }
      await assertSigned("灰名单", json);
      const ver = newer(
        newer(cloudVersionOfFn(json), cloudVersionOfFn(respHeader(json, "X-List-Version"))),
        cloudVersionOfFn(respHeader(json, "Last-Modified"))
      );
      const raws = extractDomains(json);
      if (!raws) throw new Error("返回的结构无法识别（找不到域名数组）");
      return { domains: cleanDomains(raws), version: ver, source: "云端接口" };
    }
    async function pullMirror(apiErr) {
      const cands = mirrorCandidates();
      const errs = [];
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        try {
          const body = await fetchJson(c.url, {}, mirrorTimeout);
          const envVersion = body && typeof body === "object" ? cloudVersionOfFn(body.version) : "";
          const envAt = body && typeof body === "object" ? cloudVersionOfFn(body.at) : "";
          let json = body;
          if (json && typeof json === "object" && json._enc) {
            if (typeof decryptSnapshot !== "function") throw new Error("缺少解密端口");
            json = await decryptSnapshot(json);
          }
          await assertSigned("灰名单", json);
          const raws = extractDomains(json);
          if (!raws) throw new Error("返回的结构无法识别（找不到域名数组）");
          const ver = newer(newer(cloudVersionOfFn(json), envVersion), envAt);
          return { domains: cleanDomains(raws), version: ver, source: c.name };
        } catch (e) {
          const msg = e && e.message ? e.message : "网络错误";
          errs.push(c.name + "：" + (/abort/i.test(msg) ? "超时" : msg));
        }
      }
      const head = errs.slice(0, 3).join("；");
      throw new Error("云端接口失败（" + (apiErr && apiErr.message ? apiErr.message : apiErr) + "），加密镜像亦不可用（" + head + (errs.length > 3 ? " 等" : "") + "）");
    }
    async function pull() {
      try {
        return await pullApi();
      } catch (e) {
        warn("[SilverFoxBlocker][灰名单] 云端接口失败，回退加密镜像：", e && e.message ? e.message : e);
        return await pullMirror(e);
      }
    }
    async function syncInner(force) {
      const enabled = await readFlag();
      if (!enabled && !force) return { skipped: "off" };
      let cand;
      try {
        cand = await pull();
      } catch (e) {
        warn("[SilverFoxBlocker][灰名单] 本轮跳过：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
      try {
        const cur = await new Promise(function(resolve) {
          storage.local.get({ [CLOUD_KEY]: null }, resolve);
        });
        const prev = cur && cur[CLOUD_KEY] && typeof cur[CLOUD_KEY] === "object" ? cur[CLOUD_KEY] : null;
        const prevVer = prev ? cloudStoredVersionFn(prev) || cloudVersionOfFn(prev.version) : "";
        if (prevVer) {
          if (!cand.version) {
            const msg = "灰名单缺少分发日期，无法确认不早于上次更新的 " + prevVer + "，已拒绝写入";
            warn("[SilverFoxBlocker][灰名单] " + msg);
            return { ok: false, error: msg, rejected: "older" };
          }
          if (cloudVersionOlderFn(cand.version, prevVer)) {
            const msg = "灰名单分发日期 " + cand.version + " 早于上次更新的 " + prevVer + "，已拒绝写入";
            warn("[SilverFoxBlocker][灰名单] " + msg);
            return { ok: false, error: msg, rejected: "older" };
          }
          const eq = !cloudVersionOlderFn(cand.version, prevVer) && !cloudVersionOlderFn(prevVer, cand.version);
          if (eq && !sameList(prev.domains || [], cand.domains)) {
            const msg = "灰名单同一时间戳 " + cand.version + " 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入";
            warn("[SilverFoxBlocker][灰名单] " + msg);
            return { ok: false, error: msg, rejected: "conflict" };
          }
        }
        const prevDomains = prev && Array.isArray(prev.domains) ? prev.domains : [];
        if (prev && sameList(prevDomains, cand.domains) && (!cand.version || cand.version === prevVer)) {
          flags.markRun(LAST_KEY);
          log("[SilverFoxBlocker][灰名单] 无变化（" + cand.domains.length + " 条）");
          return { ok: true, gray: cand.domains.length, version: cand.version || "", unchanged: true, source: cand.source };
        }
        const payload = {
          version: cand.version || "",
          domains: cand.domains,
          source: cand.source || "云端接口",
          updated: now()
        };
        await new Promise(function(resolve) {
          storage.local.set({ [CLOUD_KEY]: payload }, resolve);
        });
        if (runtime && runtime.lastError) throw new Error(runtime.lastError.message || "写入失败");
        flags.markRun(LAST_KEY);
        log("[SilverFoxBlocker][灰名单] 已同步 " + cand.domains.length + " 条（来源：" + payload.source + (payload.version ? "，版本 " + payload.version : "") + "）");
        return { ok: true, gray: cand.domains.length, version: payload.version, source: payload.source };
      } catch (e) {
        warn("[SilverFoxBlocker][灰名单] 写入失败：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
    }
    function readFlag() {
      return new Promise(function(r) {
        try {
          flags.read(function(f) {
            r(!!(f && f.autoCloud));
          });
        } catch (e) {
          r(true);
        }
      });
    }
    async function run(force) {
      if (inFlight) return { skipped: "busy" };
      if (!force && !await flags.due(LAST_KEY, period)) return { skipped: "not-due" };
      inFlight = syncInner(force);
      try {
        return await inFlight;
      } finally {
        inFlight = null;
      }
    }
    return { pull, run, isBusy: function() {
      return !!inFlight;
    } };
  }

  // src/domain/cluster-snapshot/index.js
  var CLUSTER_SCHEMA = "sf-cluster-2";
  var MAX_CLUSTERS = 200;
  var MAX_TOKENS = 96;
  var MAX_HASH_LIST = 16;
  var MAX_BOILERPLATE = 64;
  var MAX_REVOKED = 200;
  var MIN_OVERLAP = 2;
  var HEX_RE = /^[0-9a-f]{8,32}$/;
  var ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
  function hexList(v, max) {
    const out = [];
    const seen = /* @__PURE__ */ Object.create(null);
    const list = Array.isArray(v) ? v : [];
    for (let i = 0; i < list.length && out.length < max; i++) {
      const h = String(list[i] == null ? "" : list[i]).trim().toLowerCase();
      if (!HEX_RE.test(h) || seen[h]) continue;
      seen[h] = 1;
      out.push(h);
    }
    return out;
  }
  function strList(v, max) {
    const list = Array.isArray(v) ? v : [];
    const out = [];
    for (let i = 0; i < list.length && out.length < max; i++) {
      const s = String(list[i] == null ? "" : list[i]).trim();
      if (!s) continue;
      const x = s.slice(0, 80);
      if (out.indexOf(x) === -1) out.push(x);
    }
    return out;
  }
  function parseIsoMs(v) {
    if (typeof v !== "string") return 0;
    const s = v.trim();
    if (!ISO_RE.test(s)) return 0;
    const ms = Date.parse(s);
    return isFinite(ms) ? ms : 0;
  }
  function parseSnapshot(raw, now) {
    let j = raw;
    if (typeof j === "string") {
      try {
        j = JSON.parse(j);
      } catch (e) {
        return null;
      }
    }
    if (!j || typeof j !== "object" || Array.isArray(j) || !Array.isArray(j.clusters)) return null;
    if (String(j.schema || "").trim() !== CLUSTER_SCHEMA) return null;
    const reviewedAt = String(j.reviewedAt == null ? "" : j.reviewedAt).trim().slice(0, 40);
    const expiresAt = String(j.expiresAt == null ? "" : j.expiresAt).trim().slice(0, 40);
    const revMs = parseIsoMs(reviewedAt);
    const expMs = parseIsoMs(expiresAt);
    if (!revMs || !expMs || expMs <= revMs) return null;
    const t = typeof now === "number" && isFinite(now) ? now : Date.now();
    if (expMs <= t) return null;
    const revoked = strList(j.revoked, MAX_REVOKED);
    const revokedSet = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < revoked.length; i++) revokedSet[revoked[i].toLowerCase()] = 1;
    const boilerplate = hexList(j.boilerplate, MAX_BOILERPLATE);
    const clusters = [];
    for (let i = 0; i < j.clusters.length && clusters.length < MAX_CLUSTERS; i++) {
      const c = j.clusters[i];
      if (!c || typeof c !== "object") continue;
      const skeletons = hexList(c.skeletons || (c.skeleton ? [c.skeleton] : []), MAX_HASH_LIST);
      const doms = hexList(c.doms || (c.dom ? [c.dom] : []), MAX_HASH_LIST);
      const classes = hexList(c.classes || (c.cls ? [c.cls] : []), MAX_HASH_LIST);
      const tokens = hexList(c.tokens || c.tokenHashes, MAX_TOKENS);
      if (!skeletons.length) continue;
      if (!doms.length && !classes.length && tokens.length < MIN_OVERLAP) continue;
      const id = String(c.id || "c" + (clusters.length + 1)).slice(0, 32);
      if (revokedSet[id.toLowerCase()]) continue;
      let isRevoked = false;
      for (let k = 0; k < skeletons.length; k++) {
        if (revokedSet[skeletons[k].toLowerCase()]) {
          isRevoked = true;
          break;
        }
      }
      if (isRevoked) continue;
      const cRev = c.reviewedAt !== void 0 ? parseIsoMs(c.reviewedAt) : revMs;
      const cExp = c.expiresAt !== void 0 ? parseIsoMs(c.expiresAt) : expMs;
      if (!cRev || !cExp || cExp <= cRev) continue;
      if (cExp <= t) continue;
      clusters.push({
        id,
        size: Math.max(1, Math.min(9999, Math.floor(Number(c.size) || 1))),
        confidence: String(c.confidence || "").slice(0, 16),
        mode: String(c.mode || "") === "shadow" ? "shadow" : "warn",
        skeletons,
        doms,
        classes,
        tokens,
        reviewedAt: c.reviewedAt !== void 0 ? String(c.reviewedAt).trim().slice(0, 40) : reviewedAt,
        expiresAt: c.expiresAt !== void 0 ? String(c.expiresAt).trim().slice(0, 40) : expiresAt
      });
    }
    if (!clusters.length) return null;
    return {
      schema: CLUSTER_SCHEMA,
      version: String(j.version || j.updated || "").slice(0, 64),
      reviewedAt,
      expiresAt,
      revoked,
      boilerplate,
      clusters
    };
  }

  // src/app/autoupdate/cluster.js
  function snapshotSig(snap) {
    const s = snap || {};
    const clusters = (Array.isArray(s.clusters) ? s.clusters : []).map(function(c) {
      const o = c && typeof c === "object" ? c : {};
      function arr(v) {
        return Array.isArray(v) ? v : [];
      }
      return {
        id: String(o.id || ""),
        size: Number(o.size) || 0,
        confidence: String(o.confidence || ""),
        mode: String(o.mode || "warn"),
        skeletons: arr(o.skeletons),
        doms: arr(o.doms),
        classes: arr(o.classes),
        tokens: arr(o.tokens),
        reviewedAt: String(o.reviewedAt || ""),
        expiresAt: String(o.expiresAt || "")
      };
    });
    return JSON.stringify({
      schema: String(s.schema || ""),
      version: String(s.version || ""),
      reviewedAt: String(s.reviewedAt || ""),
      expiresAt: String(s.expiresAt || ""),
      revoked: Array.isArray(s.revoked) ? s.revoked : [],
      boilerplate: Array.isArray(s.boilerplate) ? s.boilerplate : [],
      clusters
    });
  }
  function createClusterSync(port) {
    const p = port || {};
    const flags = p.flags;
    const fetchJson = p.fetchJson;
    const storage = p.storage;
    const runtime = p.runtime;
    const decryptSnapshot = p.decryptSnapshot;
    const CLOUD_API2 = p.CLOUD_API;
    const CLOUD_API_KEY2 = p.CLOUD_API_KEY;
    const CLOUD_KEY = p.CLOUD_KEY;
    const LAST_KEY = p.LAST_KEY;
    const period = p.clusterPeriod;
    const mirror = p.mirror || {};
    const apiTimeout = p.apiTimeout || 8e3;
    const mirrorTimeout = p.mirrorTimeout || 6e3;
    const cloudVersionOfFn = p.cloudVersionOf || cloudVersionOf;
    const cloudStoredVersionFn = p.cloudStoredVersion || cloudStoredVersion;
    const cloudVersionOlderFn = p.cloudVersionOlder || cloudVersionOlder;
    const log = p.log || function() {
    };
    const warn = p.warn || function() {
    };
    const now = p.now || function() {
      return Date.now();
    };
    const verifySig = p.verifySig;
    let inFlight = null;
    async function assertSigned(label, obj) {
      if (typeof verifySig !== "function") throw new Error(label + "：缺少签名校验端口");
      let ok = false;
      try {
        ok = await verifySig(obj);
      } catch (e) {
        ok = false;
      }
      if (!ok) throw new Error(label + "：云端载荷签名缺失或无效，已拒绝写入");
    }
    function respHeader(json, name) {
      try {
        const meta = json && json.__sfMeta;
        const h = meta && meta.headers;
        return h && typeof h.get === "function" ? h.get(name) : null;
      } catch (e) {
        return null;
      }
    }
    function newer(a, b) {
      if (!a) return b || "";
      if (!b) return a;
      return cloudVersionOlderFn(a, b) ? b : a;
    }
    function mirrorCandidates() {
      const repo = mirror.repo || "";
      const branch = mirror.branch || "main";
      const dir = mirror.dir || "Cloud";
      const file = mirror.file || "cluster-snapshot.json.enc";
      const raw = "https://raw.githubusercontent.com/" + repo + "/" + branch + "/" + dir + "/" + file;
      const out = [{ name: "GitHub 镜像", url: raw + "?_=" + now() }];
      const proxies = Array.isArray(mirror.proxies) ? mirror.proxies : [];
      for (let i = 0; i < proxies.length; i++) {
        out.push({ name: proxies[i].name + " 代理", url: proxies[i].prefix + raw });
      }
      if (mirror.giteeBase) {
        out.push({ name: "Gitee 镜像", url: mirror.giteeBase + file + "?_=" + now() });
      }
      return out;
    }
    async function pullApi() {
      const url = CLOUD_API2 + "?type=cluster&_=" + now();
      const json = await fetchJson(url, { headers: { "X-API-Key": CLOUD_API_KEY2 } }, apiTimeout);
      if (String(respHeader(json, "X-Data-Stale") || "") === "1") {
        throw new Error("服务端返回旧缓存副本（X-Data-Stale），已拒绝写入");
      }
      await assertSigned("聚类快照", json);
      const snap = parseSnapshot(json, now());
      if (!snap) throw new Error("聚类快照无效（需 sf-cluster-2、带 reviewedAt/expiresAt 且未过期）");
      const ver = newer(
        newer(cloudVersionOfFn(json), cloudVersionOfFn(respHeader(json, "X-List-Version"))),
        cloudVersionOfFn(respHeader(json, "Last-Modified"))
      );
      return { snap, version: ver || snap.version || "", source: "云端接口" };
    }
    async function pullMirror(apiErr) {
      const cands = mirrorCandidates();
      const errs = [];
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        try {
          const body = await fetchJson(c.url, {}, mirrorTimeout);
          const envVersion = body && typeof body === "object" ? cloudVersionOfFn(body.version) : "";
          const envAt = body && typeof body === "object" ? cloudVersionOfFn(body.at) : "";
          let json = body;
          if (json && typeof json === "object" && json._enc) {
            if (typeof decryptSnapshot !== "function") throw new Error("缺少解密端口");
            json = await decryptSnapshot(json);
          }
          await assertSigned("聚类快照", json);
          const snap = parseSnapshot(json, now());
          if (!snap) throw new Error("聚类快照无效（需 sf-cluster-2、带 reviewedAt/expiresAt 且未过期）");
          const ver = newer(newer(cloudVersionOfFn(json), envVersion), envAt) || snap.version || "";
          return { snap, version: ver, source: c.name };
        } catch (e) {
          const msg = e && e.message ? e.message : "网络错误";
          errs.push(c.name + "：" + (/abort/i.test(msg) ? "超时" : msg));
        }
      }
      const head = errs.slice(0, 3).join("；");
      throw new Error("云端接口失败（" + (apiErr && apiErr.message ? apiErr.message : apiErr) + "），加密镜像亦不可用（" + head + (errs.length > 3 ? " 等" : "") + "）");
    }
    async function pull() {
      try {
        return await pullApi();
      } catch (e) {
        warn("[SilverFoxBlocker][聚类快照] 云端接口失败，回退加密镜像：", e && e.message ? e.message : e);
        return await pullMirror(e);
      }
    }
    async function syncInner(force) {
      const enabled = await readFlag();
      if (!enabled && !force) return { skipped: "off" };
      let cand;
      try {
        cand = await pull();
      } catch (e) {
        warn("[SilverFoxBlocker][聚类快照] 本轮跳过：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
      try {
        const cur = await new Promise(function(resolve) {
          storage.local.get({ [CLOUD_KEY]: null }, resolve);
        });
        const prev = cur && cur[CLOUD_KEY] && typeof cur[CLOUD_KEY] === "object" ? cur[CLOUD_KEY] : null;
        const prevVer = prev ? cloudStoredVersionFn(prev) || cloudVersionOfFn(prev.version) : "";
        if (prevVer) {
          if (!cand.version) {
            const msg = "聚类快照缺少分发日期，无法确认不早于上次更新的 " + prevVer + "，已拒绝写入";
            warn("[SilverFoxBlocker][聚类快照] " + msg);
            return { ok: false, error: msg, rejected: "older" };
          }
          if (cloudVersionOlderFn(cand.version, prevVer)) {
            const msg = "聚类快照分发日期 " + cand.version + " 早于上次更新的 " + prevVer + "，已拒绝写入";
            warn("[SilverFoxBlocker][聚类快照] " + msg);
            return { ok: false, error: msg, rejected: "older" };
          }
          const eq = !cloudVersionOlderFn(cand.version, prevVer) && !cloudVersionOlderFn(prevVer, cand.version);
          if (eq && snapshotSig(prev) !== snapshotSig(cand.snap)) {
            const msg = "聚类快照同一时间戳 " + cand.version + " 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入";
            warn("[SilverFoxBlocker][聚类快照] " + msg);
            return { ok: false, error: msg, rejected: "conflict" };
          }
        }
        if (prev && snapshotSig(prev) === snapshotSig(cand.snap) && (!cand.version || cand.version === prevVer)) {
          flags.markRun(LAST_KEY);
          log("[SilverFoxBlocker][聚类快照] 无变化（" + cand.snap.clusters.length + " 簇）");
          return { ok: true, clusters: cand.snap.clusters.length, version: cand.version || "", unchanged: true, source: cand.source };
        }
        const payload = {
          version: cand.version || cand.snap.version || "",
          schema: cand.snap.schema || "",
          reviewedAt: cand.snap.reviewedAt || "",
          expiresAt: cand.snap.expiresAt || "",
          revoked: cand.snap.revoked || [],
          boilerplate: cand.snap.boilerplate || [],
          clusters: cand.snap.clusters || [],
          source: cand.source || "云端接口",
          updated: now()
        };
        await new Promise(function(resolve) {
          storage.local.set({ [CLOUD_KEY]: payload }, resolve);
        });
        if (runtime && runtime.lastError) throw new Error(runtime.lastError.message || "写入失败");
        flags.markRun(LAST_KEY);
        log("[SilverFoxBlocker][聚类快照] 已同步 " + payload.clusters.length + " 簇（来源：" + payload.source + (payload.version ? "，版本 " + payload.version : "") + "）");
        return { ok: true, clusters: payload.clusters.length, version: payload.version, source: payload.source };
      } catch (e) {
        warn("[SilverFoxBlocker][聚类快照] 写入失败：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
    }
    function readFlag() {
      return new Promise(function(r) {
        try {
          flags.read(function(f) {
            r(!!(f && f.autoCloud));
          });
        } catch (e) {
          r(true);
        }
      });
    }
    async function run(force) {
      if (inFlight) return { skipped: "busy" };
      if (!force && !await flags.due(LAST_KEY, period)) return { skipped: "not-due" };
      inFlight = syncInner(force);
      try {
        return await inFlight;
      } finally {
        inFlight = null;
      }
    }
    return { pull, run, isBusy: function() {
      return !!inFlight;
    } };
  }

  // src/app/alarms/index.js
  var alarms_exports = {};
  __export(alarms_exports, {
    createAlarmRegistry: () => createAlarmRegistry,
    createAlarmScheduler: () => createAlarmScheduler
  });

  // src/app/alarms/registry.js
  function createAlarmRegistry() {
    const exact = /* @__PURE__ */ new Map();
    const prefixes = [];
    function define2(name, handler) {
      if (!name || typeof name !== "string") throw new Error("alarm name must be a non-empty string");
      if (typeof handler !== "function") throw new Error("alarm handler must be a function: " + name);
      if (exact.has(name)) throw new Error("alarm already defined: " + name);
      exact.set(name, handler);
    }
    function definePrefix(prefix, handler) {
      if (!prefix || typeof prefix !== "string") throw new Error("alarm prefix must be a non-empty string");
      if (typeof handler !== "function") throw new Error("alarm handler must be a function: " + prefix);
      for (let i = 0; i < prefixes.length; i++) {
        if (prefixes[i].prefix === prefix) throw new Error("alarm prefix already defined: " + prefix);
      }
      prefixes.push({ prefix, handler });
    }
    function dispatch(alarm) {
      if (!alarm || !alarm.name) return false;
      const name = String(alarm.name);
      const hit = exact.get(name);
      if (hit) {
        hit(alarm);
        return true;
      }
      for (let i = 0; i < prefixes.length; i++) {
        if (name.indexOf(prefixes[i].prefix) === 0) {
          prefixes[i].handler(alarm);
          return true;
        }
      }
      return false;
    }
    function names() {
      return Array.from(exact.keys());
    }
    function prefixes_() {
      return prefixes.map(function(p) {
        return p.prefix;
      });
    }
    return { define: define2, definePrefix, dispatch, names, prefixes: prefixes_ };
  }

  // src/app/alarms/schedule.js
  function createAlarmScheduler(port) {
    const p = port || {};
    const alarms = p.alarms;
    const now = p.now || function() {
      return Date.now();
    };
    function ensurePeriodic(name, periodMinutes, firstDelayMinutes) {
      if (!alarms || !alarms.get) return;
      try {
        alarms.get(name, function(a) {
          if (a) return;
          try {
            const opt = { periodInMinutes: periodMinutes };
            if (typeof firstDelayMinutes === "number") opt.delayInMinutes = firstDelayMinutes;
            alarms.create(name, opt);
          } catch (e) {
          }
        });
      } catch (e) {
      }
    }
    function fireOnce(name, delayMs) {
      if (!alarms || !alarms.create) return;
      try {
        alarms.create(name, { when: now() + delayMs });
      } catch (e) {
      }
    }
    function cancel(name) {
      if (!alarms || !alarms.clear) return;
      try {
        alarms.clear(name, function() {
        });
      } catch (e) {
      }
    }
    return { ensurePeriodic, fireOnce, cancel };
  }

  // src/app/notify/index.js
  var notify_exports = {};
  __export(notify_exports, {
    createDesktopNotifier: () => createDesktopNotifier,
    createExeNotificationActions: () => createExeNotificationActions,
    createNotificationRouter: () => createNotificationRouter
  });

  // src/app/notify/desktop.js
  function createDesktopNotifier(port) {
    const p = port || {};
    const notifications = p.notifications;
    const runtime = p.runtime;
    const t = p.t || function(zh) {
      return zh;
    };
    const now = p.now || function() {
      return Date.now();
    };
    const setTimer = p.setTimeout || (typeof setTimeout === "function" ? setTimeout : null);
    const EXE_PREFIX = p.EXE_PREFIX || "sf-exe-";
    const DANGER_PREFIX = p.DANGER_PREFIX || "sf-";
    const DANGER_TTL_MS = typeof p.DANGER_TTL_MS === "number" ? p.DANGER_TTL_MS : 1e4;
    function iconUrl() {
      try {
        return runtime.getURL("icons/icon128.png");
      } catch (e) {
        return "";
      }
    }
    function clear(nid, readLastError) {
      try {
        if (!nid || !notifications || !notifications.clear) return;
        notifications.clear(nid, function() {
          if (readLastError) void runtime.lastError;
        });
      } catch (e) {
      }
    }
    function exePaused(o) {
      const oo = o || {};
      try {
        if (!notifications || !notifications.create) return null;
        const dlId = oo.downloadId;
        const nid = EXE_PREFIX + (dlId != null ? String(dlId) : "x" + now());
        const host = oo.host || "";
        const filename = oo.filename || "";
        notifications.create(nid, {
          type: "basic",
          iconUrl: iconUrl(),
          title: t("已暂停一个可执行文件下载", "An executable download was paused"),
          message: t(
            "来自 " + (host || "未知站点") + " 的 " + (filename || "文件") + " 可能不是由你的点击触发的，已暂停。点「继续下载」放行，或到下载栏里恢复 / 删除。",
            "The " + (filename || "file") + " from " + (host || "an unknown site") + " may not have been triggered by your click, so it was paused. Choose Resume to allow it, or resume / delete it from the download bar."
          ),
          priority: 1,
          // 没有页面内确认条可挂时的唯一出口，必须给「继续」和「保持拦截」两条路
          buttons: [{ title: t("继续下载", "Resume") }, { title: t("保持拦截", "Keep blocked") }],
          requireInteraction: false
        }, function() {
          void runtime.lastError;
        });
        return nid;
      } catch (e) {
        return null;
      }
    }
    function danger(o) {
      const oo = o || {};
      try {
        if (!notifications || !notifications.create) return null;
        const nid = DANGER_PREFIX + now();
        notifications.create(nid, {
          type: "basic",
          iconUrl: iconUrl(),
          title: oo.title || t("⚠️ SilverFoxBlocker 提醒", "⚠️ SilverFoxBlocker alert"),
          message: oo.message || t("发现高风险站点", "High-risk site found"),
          priority: 1,
          requireInteraction: false
        }, function() {
        });
        if (setTimer) {
          setTimer(function() {
            clear(nid, false);
          }, DANGER_TTL_MS);
        }
        return nid;
      } catch (e) {
        return null;
      }
    }
    return {
      exePaused,
      danger,
      clear,
      EXE_PREFIX
    };
  }

  // src/app/notify/actions.js
  function createExeNotificationActions(port) {
    const p = port || {};
    const EXE_PREFIX = p.EXE_PREFIX || "sf-exe-";
    const clear = p.clear || function() {
    };
    const resume = p.resume || function() {
    };
    const cancel = p.cancel || function() {
    };
    function button(nid, btnIndex) {
      if (typeof nid !== "string" || nid.indexOf(EXE_PREFIX) !== 0) return false;
      const raw = nid.slice(EXE_PREFIX.length);
      const dlId = /^\d+$/.test(raw) ? Number(raw) : null;
      clear(nid, true);
      if (dlId == null) return true;
      if (btnIndex === 0) {
        resume(dlId, function() {
        });
      } else {
        cancel(dlId);
      }
      return true;
    }
    return { button };
  }

  // src/app/notify/router.js
  function createNotificationRouter() {
    const clickedRules = [];
    const buttonRules = [];
    function add(rules, prefix, handler, evName) {
      if (!prefix || typeof prefix !== "string") throw new Error("notification prefix must be a non-empty string");
      if (typeof handler !== "function") throw new Error("notification handler must be a function: " + prefix);
      for (let i = 0; i < rules.length; i++) {
        if (rules[i].prefix === prefix) throw new Error(evName + " prefix already routed: " + prefix);
      }
      rules.push({ prefix, handler });
    }
    function onClicked(prefix, handler) {
      add(clickedRules, prefix, handler, "onClicked");
    }
    function onButton(prefix, handler) {
      add(buttonRules, prefix, handler, "onButtonClicked");
    }
    function route(rules, nid, btnIndex) {
      if (typeof nid !== "string" || !nid) return false;
      for (let i = 0; i < rules.length; i++) {
        if (nid.indexOf(rules[i].prefix) === 0) {
          rules[i].handler(nid, btnIndex);
          return true;
        }
      }
      return false;
    }
    function clicked(nid) {
      return route(clickedRules, nid, void 0);
    }
    function button(nid, btnIndex) {
      return route(buttonRules, nid, btnIndex);
    }
    function routes() {
      return {
        clicked: clickedRules.map(function(r) {
          return r.prefix;
        }),
        button: buttonRules.map(function(r) {
          return r.prefix;
        })
      };
    }
    return { onClicked, onButton, clicked, button, routes };
  }

  // src/app/intel/index.js
  var intel_exports = {};
  __export(intel_exports, {
    ADBLOCK_LISTS: () => ADBLOCK_LISTS,
    INTEL_RESULT_TTL_MS: () => INTEL_RESULT_TTL_MS,
    OPENPHISH_FEED_SOURCES: () => OPENPHISH_FEED_SOURCES,
    PARTNER_UPDATE: () => PARTNER_UPDATE,
    PD_FEED_SOURCES: () => PD_FEED_SOURCES,
    createAdBlockList: () => createAdBlockList,
    createFoxApi: () => createFoxApi,
    createHaGeZi: () => createHaGeZi,
    createIntelRegistry: () => createIntelRegistry,
    createOpenPhish: () => createOpenPhish,
    createPartnerOfficial: () => createPartnerOfficial,
    createPhishDestroy: () => createPhishDestroy,
    createResultCache: () => createResultCache,
    hgFeedSources: () => hgFeedSources
  });

  // src/app/intel/registry.js
  var REQUIRED_FIELDS = ["id", "kind", "settingsKey", "notifyType"];
  var REQUIRED_METHODS = ["load", "update", "hit", "stat", "release", "notify"];
  function assertSource(s) {
    if (!s || typeof s !== "object") throw new Error("intel source must be an object");
    REQUIRED_FIELDS.forEach(function(f) {
      if (!s[f] || typeof s[f] !== "string") throw new Error("intel source missing field: " + f);
    });
    REQUIRED_METHODS.forEach(function(m) {
      if (typeof s[m] !== "function") throw new Error("intel source " + s.id + " missing method: " + m);
    });
  }
  function createIntelRegistry(sources) {
    const map = /* @__PURE__ */ new Map();
    (sources || []).forEach(function(s) {
      assertSource(s);
      if (map.has(s.id)) throw new Error("intel source id duplicated: " + s.id);
      map.set(s.id, s);
    });
    function get(id) {
      return map.get(id) || null;
    }
    function has(id) {
      return map.has(id);
    }
    function all() {
      return Array.from(map.values());
    }
    function ids() {
      return Array.from(map.keys());
    }
    function group(kind) {
      return all().filter(function(s) {
        return s.kind === kind;
      }).map(function(s) {
        return s.id;
      });
    }
    function releaseAll() {
      all().forEach(function(s) {
        try {
          s.release();
        } catch (e) {
        }
      });
    }
    return { get, has, all, ids, group, releaseAll };
  }

  // src/app/intel/result-cache.js
  var INTEL_RESULT_TTL_MS = 10 * 60 * 1e3;
  function createResultCache(p) {
    const o = p || {};
    const ttl = Number(o.ttl) > 0 ? Number(o.ttl) : INTEL_RESULT_TTL_MS;
    const now = typeof o.now === "function" ? o.now : function() {
      return Date.now();
    };
    const map = /* @__PURE__ */ Object.create(null);
    function get(host) {
      if (!host) return null;
      const e = map[host];
      if (!e) return null;
      return now() - e.t < ttl ? e : null;
    }
    function put(host, results, errors) {
      if (!host) return;
      map[host] = { t: now(), r: results, e: errors };
    }
    return { get, put };
  }

  // src/domain/intel/fox-lookup.js
  function normalizeFoxLookup(json) {
    if (!json || typeof json !== "object" || typeof json.official !== "boolean") {
      return { ok: false, reason: "format" };
    }
    return {
      ok: true,
      official: json.official,
      // matched / source 只用于日志与调试展示，非字符串一律当空串（不当成「未命中」的依据）
      matched: String(json.matched == null ? "" : json.matched),
      source: String(json.source == null ? "" : json.source)
    };
  }

  // src/app/intel/foxapi.js
  function createFoxApi(env) {
    const cache = /* @__PURE__ */ new Map();
    let lastAt = 0;
    let queue = Promise.resolve();
    const maxCache = env.maxCache || 500;
    async function request(h, key) {
      const AC = env.AbortController;
      const ctrl = AC ? new AC() : null;
      const timer = env.setTimeout(function() {
        try {
          if (ctrl) ctrl.abort();
        } catch (e) {
        }
      }, env.timeout);
      try {
        const res = await env.fetch(env.endpoint + "?domain=" + encodeURIComponent(h), {
          method: "GET",
          headers: { "Authorization": "Bearer " + key },
          cache: "no-store",
          signal: ctrl ? ctrl.signal : void 0
        });
        if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, reason: "auth" };
        if (res.status === 429) return { ok: false, status: 429, reason: "ratelimit" };
        if (!res.ok) return { ok: false, status: res.status, reason: "http" };
        let j = null;
        try {
          j = await res.json();
        } catch (e) {
          return { ok: false, reason: "json" };
        }
        return normalizeFoxLookup(j);
      } catch (e) {
        const aborted = e && (e.name === "AbortError" || /abort/i.test(String(e.message || "")));
        return { ok: false, reason: aborted ? "timeout" : "network" };
      } finally {
        env.clearTimeout(timer);
      }
    }
    async function lookup(host) {
      const h = String(host || "").toLowerCase().trim();
      if (!h) return { ok: false, reason: "no_host" };
      const cached = cache.get(h);
      if (cached && env.now() - cached.t < env.cacheTtl) return cached.data;
      const s = await env.getSettings();
      const ti = s && s.threatIntel || {};
      const cfg = ti.providers && ti.providers.foxapi || {};
      if (!ti.enabled || !cfg.enabled) return { ok: false, reason: "disabled" };
      let key = cfg.apiKey || "";
      if (key && typeof env.looksEncrypted === "function" && env.looksEncrypted(key)) {
        try {
          key = await env.decryptKey(key);
        } catch (e) {
          key = "";
        }
      }
      if (!key) return { ok: false, reason: "no_key" };
      const run = async function() {
        const wait = env.minInterval - (env.now() - lastAt);
        if (wait > 0) await new Promise(function(r) {
          env.setTimeout(r, wait);
        });
        lastAt = env.now();
        const data = await request(h, key);
        if (data && data.ok) {
          cache.set(h, { t: env.now(), data });
          if (cache.size > maxCache) {
            const first = cache.keys().next().value;
            if (first) cache.delete(first);
          }
        }
        return data;
      };
      const task = queue.then(run, run);
      queue = task.then(function() {
      }, function() {
      });
      return task;
    }
    return {
      lookup,
      // 测试用：缓存容器与「上次请求时间」需要能从外面看清（限流与 TTL 都要断言）
      _cache: cache,
      _lastAt: function() {
        return lastAt;
      }
    };
  }

  // src/domain/intel/domain-hit.js
  function normalize(host) {
    let d = String(host || "").toLowerCase();
    if (d.charAt(d.length - 1) === ".") d = d.slice(0, -1);
    return d;
  }
  function domainHitWith(host, test) {
    let d = normalize(host);
    while (d) {
      if (test(d)) return true;
      const i = d.indexOf(".");
      if (i < 0) return false;
      d = d.slice(i + 1);
    }
    return false;
  }
  function domainHit(set, host) {
    if (!set || !set.size) return false;
    return domainHitWith(host, function(d) {
      return set.has(d);
    });
  }

  // src/domain/intel/bloom.js
  function hashInto(out, s, start, end) {
    let h1 = 2166136261, h2 = 668265261;
    for (let i = start; i < end; i++) {
      let c = s.charCodeAt(i);
      if (c >= 65 && c <= 90) c += 32;
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = h2 + c >>> 0;
      h2 = Math.imul(h2, 2246822519) >>> 0;
      h2 = (h2 ^ h2 >>> 13) >>> 0;
    }
    out.h1 = h1 >>> 0;
    out.h2 = h2 >>> 0;
  }
  function bloomSetAt(bits, m, k, h1, h2) {
    const a = h1 >>> 0;
    const b = (h2 | 1) >>> 0;
    for (let i = 0; i < k; i++) {
      const idx = (a + Math.imul(i, b) >>> 0) % m;
      bits[idx >>> 3] |= 1 << (idx & 7);
    }
  }
  function bloomTestAt(bits, m, k, h1, h2) {
    const a = h1 >>> 0;
    const b = (h2 | 1) >>> 0;
    for (let i = 0; i < k; i++) {
      const idx = (a + Math.imul(i, b) >>> 0) % m;
      if ((bits[idx >>> 3] & 1 << (idx & 7)) === 0) return false;
    }
    return true;
  }

  // src/domain/intel/feed-parse.js
  function parseDomainLines(text) {
    const lines = String(text).split(/\r?\n/).map(function(l) {
      return l.trim();
    }).filter(function(l) {
      return l && l.charAt(0) !== "#";
    });
    const domains = /* @__PURE__ */ new Set();
    for (const u of lines) {
      try {
        let host = u;
        if (/^https?:\/\//i.test(host)) {
          host = new URL(host).hostname;
        } else if (host.indexOf("://") >= 0) {
          host = host.split("://")[1].split("/")[0].split("?")[0];
        } else {
          host = host.split("/")[0].split("?")[0];
        }
        if (host && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)) domains.add(host.toLowerCase());
      } catch (e) {
      }
    }
    return Array.from(domains);
  }

  // src/domain/net/safe-bloom.js
  var _B64_ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var _B64_MAP = (function() {
    const m = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < _B64_ALPHA.length; i++) m[_B64_ALPHA.charAt(i)] = i;
    m["-"] = 62;
    m["_"] = 63;
    return m;
  })();

  // src/data/partner-scope.js
  var PARTNER_LIMITS = {
    penalty: 45,
    // 未收录 → 风险分 +45（仅在仿冒语境下、且无足够正向证据时）
    trustReduce: 12,
    // 白名单可信降分上限（仅 fresh + 非 danger + 双源正证）
    freshDays: 30,
    // 名单更新日距今 ≤30 天：可用于「可信降分」
    maxAgeDays: 180,
    // 超过：整份名单不再参与任何判定（避免过期白名单变成漏报源）
    minPositiveSources: 2
    // 双源正证：至少两项彼此独立的本地正向证据
  };
  var PARTNER_UPDATE = {
    url: "https://site-directory-cache.pages.dev/official-domains.json",
    periodMs: 1296e6,
    // 15 天（15 * 24 * 3600 * 1000）
    retryMs: 18e5,
    // 自动更新失败后 30 分钟内不重试（手动不受限）
    timeoutMs: 3e4,
    // 3.9 MB 名单，给足超时
    maxBytes: 12582912
    // 响应体积上限 12 MB，防止异常大包占内存
  };
  var PARTNER_DENY_APEXES = [
    // 共享托管 / 用户内容平台
    "github.io",
    "githubusercontent.com",
    "gitlab.io",
    "gitee.io",
    "bitbucket.io",
    "vercel.app",
    "now.sh",
    "netlify.app",
    "netlify.com",
    "pages.dev",
    "workers.dev",
    "herokuapp.com",
    "herokussl.com",
    "appspot.com",
    "web.app",
    "firebaseapp.com",
    "glitch.me",
    "surge.sh",
    "fly.dev",
    "onrender.com",
    "render.com",
    "railway.app",
    "replit.dev",
    "replit.app",
    "repl.co",
    "deno.dev",
    "neocities.org",
    "blogspot.com",
    "blogger.com",
    "wordpress.com",
    "tumblr.com",
    "wixsite.com",
    "wix.com",
    "weebly.com",
    "squarespace.com",
    "medium.com",
    "substack.com",
    "notion.site",
    "notion.so",
    "telegraph.ph",
    // 云存储 / CDN / 基础设施根域
    "cloudfront.net",
    "amazonaws.com",
    "azurewebsites.net",
    "azureedge.net",
    "cloudapp.net",
    "aliyuncs.com",
    "myqcloud.com",
    "qcloud.com",
    "qiniudn.com",
    "bcebos.com",
    "upyun.com",
    "upaiyun.com",
    "cdn77.org",
    "fastly.net",
    "akamaized.net",
    "akamai.net",
    "cloudflare.com",
    "cloudflare.net",
    "cloudflare-dns.com",
    "googleapis.com",
    "gstatic.com",
    "googleusercontent.com",
    "fbcdn.net",
    "googlevideo.com",
    "googletagmanager.com",
    "domaincontrol.com",
    // 短链
    "bit.ly",
    "bitly.com",
    "t.co",
    "tinyurl.com",
    "tiny.cc",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "v.gd",
    "rebrand.ly",
    "cutt.ly",
    "shorturl.at",
    "s.id",
    "t.cn",
    "url.cn",
    "dwz.cn",
    "suo.im",
    "mrw.so",
    "sourl.cn",
    "b23.tv",
    // 免费动态域名 / 隧道
    "ddns.net",
    "duckdns.org",
    "no-ip.org",
    "no-ip.com",
    "dynu.net",
    "hopto.org",
    "zapto.org",
    "dyndns.org",
    "freeddns.org",
    "ngrok.io",
    "ngrok-free.app",
    "trycloudflare.com",
    "localhost.run",
    "loca.lt",
    "serveo.net"
  ];

  // src/domain/intel/partner-list.js
  function partnerHostKey(raw) {
    let h = String(raw == null ? "" : raw).trim().toLowerCase();
    if (!h || h.length > 253) return "";
    if (h.indexOf("://") !== -1 || h.indexOf("/") !== -1 || h.indexOf("*") !== -1) return "";
    h = stripWww(h);
    if (h.endsWith(".")) h = h.slice(0, -1);
    if (!h || h.indexOf("..") !== -1 || h.endsWith("-") || h.startsWith("-")) return "";
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(h)) return "";
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return "";
    return h;
  }
  function partnerScopeAllows(raw) {
    const h = partnerHostKey(raw);
    if (!h) return false;
    for (let i = 0; i < PARTNER_DENY_APEXES.length; i++) {
      const d = PARTNER_DENY_APEXES[i];
      if (h === d || h.endsWith("." + d)) return false;
    }
    const reg = registrableDomain(h);
    if (!reg || reg.indexOf(".") === -1) return false;
    if (isPublicSuffix(h) || isPublicSuffix(reg)) return false;
    return true;
  }
  function preparePartnerEntries(entries) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    const dropped = { invalid: 0, scope: 0, duplicate: 0, nonstring: 0 };
    if (!Array.isArray(entries)) return { domains: out, dropped };
    for (let i = 0; i < entries.length; i++) {
      const raw = entries[i];
      if (typeof raw !== "string") {
        dropped.nonstring++;
        continue;
      }
      const k = partnerHostKey(raw);
      if (!k) {
        dropped.invalid++;
        continue;
      }
      if (!partnerScopeAllows(k)) {
        dropped.scope++;
        continue;
      }
      const reg = registrableDomain(k);
      if (!reg || reg.indexOf(".") === -1) {
        dropped.invalid++;
        continue;
      }
      if (seen.has(reg)) {
        dropped.duplicate++;
        continue;
      }
      seen.add(reg);
      out.push(reg);
    }
    return { domains: out, dropped };
  }
  function partnerAgeDays(meta, nowMs) {
    const m = meta || {};
    const v = String(m.updated || m.version || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    const t = Date.parse(v + "T00:00:00Z");
    if (!isFinite(t)) return null;
    const now = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : Date.now();
    return Math.max(0, Math.floor((now - t) / 864e5));
  }
  function partnerFreshness(ageDays) {
    if (typeof ageDays !== "number" || !isFinite(ageDays) || ageDays < 0) return "expired";
    if (ageDays <= PARTNER_LIMITS.freshDays) return "fresh";
    if (ageDays <= PARTNER_LIMITS.maxAgeDays) return "stale";
    return "expired";
  }

  // src/app/intel/partner-official.js
  var BUNDLED_PATH = "partner/official-domains.json";
  function createPartnerOfficial(env) {
    let state = null;
    let loading = null;
    let meta = null;
    let updating = false;
    function tt(zh, en) {
      try {
        return typeof env.t === "function" ? env.t(zh, en) : en || zh;
      } catch (e) {
        return en || zh;
      }
    }
    function normMeta(raw) {
      const m = raw && typeof raw === "object" ? raw : {};
      return {
        updated: typeof m.updated === "number" && isFinite(m.updated) ? m.updated : 0,
        version: String(m.version || "").slice(0, 10),
        count: typeof m.count === "number" && isFinite(m.count) ? m.count : 0,
        error: String(m.error || ""),
        lastAttempt: typeof m.lastAttempt === "number" && isFinite(m.lastAttempt) ? m.lastAttempt : 0
      };
    }
    async function readMetaSafe() {
      if (meta) return meta;
      let raw = null;
      try {
        if (typeof env.readMeta === "function") raw = await env.readMeta();
      } catch (e) {
      }
      meta = normMeta(raw);
      return meta;
    }
    async function saveMeta(next) {
      meta = normMeta(next);
      try {
        if (typeof env.writeMeta === "function") await env.writeMeta(meta);
      } catch (e) {
      }
    }
    function parsePayload(text) {
      let j = null;
      try {
        j = typeof text === "string" ? JSON.parse(text) : text;
      } catch (e) {
        return null;
      }
      if (!j || typeof j !== "object" || !Array.isArray(j.domains)) return null;
      const updated = String(j.updated || j.version || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(updated)) return null;
      const prep = preparePartnerEntries(j.domains);
      if (!prep.domains.length) return null;
      return {
        updated,
        source: String(j.source || ""),
        domains: prep.domains,
        set: new Set(prep.domains),
        dropped: prep.dropped,
        rawCount: j.domains.length
      };
    }
    async function load() {
      try {
        if (typeof env.readCache === "function") {
          const cached = await env.readCache();
          const p = parsePayload(cached);
          if (p) return Object.assign(p, { origin: "cache" });
        }
      } catch (e) {
      }
      try {
        const text = await env.loadText(env.getUrl(BUNDLED_PATH));
        const p = parsePayload(text);
        if (p) return Object.assign(p, { origin: "bundled" });
      } catch (e) {
      }
      return null;
    }
    function ensure() {
      if (state) return Promise.resolve(state);
      if (loading) return loading;
      loading = load().then(function(st) {
        loading = null;
        if (st) state = st;
        return state;
      }, function() {
        loading = null;
        return null;
      });
      return loading;
    }
    async function lookup(host) {
      const st = await ensure();
      if (!st) return { ok: false, reason: "load" };
      const key = partnerHostKey(host);
      if (!key) return { ok: false, reason: "invalid" };
      const ageDays = partnerAgeDays({ updated: st.updated }, env.now());
      const freshness = partnerFreshness(ageDays);
      if (!partnerScopeAllows(key)) {
        return { ok: false, reason: "scope", source: "local", via: "local", version: st.updated, ageDays, freshness, scopeOk: false };
      }
      const reg = registrableDomain(key);
      return {
        ok: true,
        official: st.set.has(reg),
        source: "local",
        via: "local",
        version: st.updated,
        ageDays,
        freshness,
        scopeOk: true
      };
    }
    async function refresh() {
      const urls = Array.isArray(env.remoteUrls) ? env.remoteUrls : [];
      if (!urls.length) return { ok: false, reason: "no_source" };
      const cur = await ensure();
      const failures = [];
      for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        try {
          const text = await env.fetchText(url, { timeout: env.timeout || PARTNER_UPDATE.timeoutMs });
          if (typeof text !== "string" || !text) throw new Error(tt("响应为空", "Empty response"));
          if (PARTNER_UPDATE.maxBytes && text.length > PARTNER_UPDATE.maxBytes) {
            throw new Error(tt("响应体积异常", "Response too large"));
          }
          const p = parsePayload(text);
          if (!p) throw new Error(tt("内容不是有效的合作者名单", "Not a valid partner list"));
          if (cur && p.updated < cur.updated) throw new Error(tt("远端版本较旧", "Remote version is older") + ": " + p.updated);
          state = Object.assign(p, { origin: "remote" });
          try {
            if (typeof env.writeCache === "function") {
              await env.writeCache({ updated: p.updated, source: p.source, domains: p.domains });
            }
          } catch (e) {
          }
          return { ok: true, version: p.updated, count: p.domains.length, source: url };
        } catch (e) {
          let host = url;
          try {
            host = new URL(url).host;
          } catch (e2) {
          }
          failures.push(host + ": " + (e && e.message || String(e)));
        }
      }
      return {
        ok: false,
        reason: "refresh",
        error: failures.join(tt("；", "; ")) || tt("全部下载源均不可达", "All sources unreachable")
      };
    }
    async function update(force) {
      const manual = force === true;
      if (updating) return { ok: false, skipped: true, busy: true, manual };
      updating = true;
      try {
        let s = null;
        try {
          if (typeof env.getSettings === "function") s = await env.getSettings();
        } catch (e) {
        }
        const enabled = !!(s && s.partnerSnapshot && s.partnerSnapshot.enabled !== false);
        if (!manual && !enabled) return { ok: false, skipped: true, reason: "list-off", manual: false };
        const m = await readMetaSafe();
        const now = env.now();
        if (!manual) {
          if (m.updated && now - m.updated < PARTNER_UPDATE.periodMs) {
            return { ok: true, skipped: true, reason: "up-to-date", count: m.count || 0, version: m.version || "", manual: false };
          }
          if (m.lastAttempt && now - m.lastAttempt < PARTNER_UPDATE.retryMs) {
            return { ok: false, skipped: true, reason: "retry-cooling", count: m.count || 0, manual: false };
          }
        }
        const r = await refresh();
        if (r && r.ok) {
          await saveMeta({
            updated: now,
            version: r.version || "",
            count: r.count || 0,
            error: "",
            lastAttempt: now
          });
          return {
            ok: true,
            skipped: false,
            count: r.count || 0,
            version: r.version || "",
            source: r.source || "",
            manual
          };
        }
        const err = r && r.error ? r.error : r && r.reason === "no_source" ? tt("未配置更新源", "No update source configured") : r && r.reason || tt("全部下载源均不可达", "All sources unreachable");
        await saveMeta(Object.assign({}, m, { error: err, lastAttempt: now }));
        return { ok: false, error: err, manual, skipped: false };
      } finally {
        updating = false;
      }
    }
    function info() {
      if (!state) return null;
      return {
        updated: state.updated,
        origin: state.origin,
        count: state.set.size,
        rawCount: state.rawCount,
        dropped: state.dropped,
        ageDays: partnerAgeDays({ updated: state.updated }, env.now()),
        freshness: partnerFreshness(partnerAgeDays({ updated: state.updated }, env.now()))
      };
    }
    return { lookup, refresh, update, info };
  }

  // src/app/intel/sources/openphish.js
  var OPENPHISH_FEED_SOURCES = [
    "https://fastly.jsdelivr.net/gh/openphish/public_feed@main/feed.txt",
    "https://gcore.jsdelivr.net/gh/openphish/public_feed@main/feed.txt",
    "https://testingcf.jsdelivr.net/gh/openphish/public_feed@main/feed.txt",
    "https://gh-proxy.com/https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt",
    "https://cdn.jsdelivr.net/gh/openphish/public_feed@main/feed.txt",
    "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt",
    "https://openphish.com/feed.txt"
  ];
  var LIST_KEY = "sfOpenPhishDomains";
  var META_KEY = "sfOpenPhishMeta";
  var TIMEOUT_MS = 15e3;
  function createOpenPhish(env) {
    const e = env;
    let domains = null;
    let meta = null;
    async function load() {
      try {
        const r = await new Promise(function(res) {
          e.storage.local.get({ [LIST_KEY]: [], [META_KEY]: null }, res);
        });
        domains = new Set((r[LIST_KEY] || []).map(function(d) {
          return String(d).toLowerCase();
        }));
        meta = r[META_KEY] || { updated: 0, count: domains.size, error: "" };
      } catch (err) {
        domains = /* @__PURE__ */ new Set();
        meta = { updated: 0, count: 0, error: "" };
      }
      return domains;
    }
    async function fetchFeed() {
      const failures = [];
      for (const src of OPENPHISH_FEED_SOURCES) {
        try {
          const ctrl = new e.AbortController();
          const to = e.setTimeout(function() {
            try {
              ctrl.abort();
            } catch (_) {
            }
          }, TIMEOUT_MS);
          let res;
          try {
            res = await e.fetch(src, { method: "GET", cache: "no-store", signal: ctrl.signal, redirect: "follow" });
          } finally {
            e.clearTimeout(to);
          }
          if (!res.ok) throw new Error("HTTP " + res.status);
          const text = await res.text();
          const arr = parseDomainLines(text);
          if (arr.length === 0) throw new Error(e.t("内容非 feed（无可解析域名）", "Not a feed (no domains could be parsed)"));
          const m = { updated: e.now(), count: arr.length, error: "", source: src };
          await new Promise(function(res2) {
            e.storage.local.set({ [LIST_KEY]: arr, [META_KEY]: m }, res2);
          });
          domains = new Set(arr);
          meta = m;
          return { ok: true, count: arr.length, source: src };
        } catch (err) {
          const host = (function() {
            try {
              return new URL(src).host;
            } catch (_) {
              return src;
            }
          })();
          failures.push(host + ": " + (err && err.message || String(err)));
        }
      }
      const brief = failures.map(function(s) {
        return s.replace("Failed to fetch", e.t("网络不可达", "Network unreachable"));
      }).join(e.t("；", "; "));
      const errMsg = brief || e.t("所有更新源均失败", "All update sources failed");
      try {
        meta = { updated: e.now(), count: domains ? domains.size : 0, error: errMsg };
        await new Promise(function(res) {
          e.storage.local.set({ [META_KEY]: meta }, res);
        });
      } catch (_) {
      }
      return { ok: false, error: errMsg, attempts: failures.length };
    }
    async function update(force) {
      const manual = force === true;
      const s = await e.getSettings();
      if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: "master-off" };
      const op = s && s.openphish || {};
      if (!manual && !op.enabled) return { ok: false, skipped: true, reason: "list-off" };
      let last = meta && meta.updated || 0;
      if (!last) {
        const m = await new Promise(function(res) {
          e.storage.local.get({ [META_KEY]: { updated: 0 } }, res);
        });
        last = m[META_KEY] && m[META_KEY].updated || 0;
        if (!meta && m[META_KEY]) meta = m[META_KEY];
      }
      if (!manual && e.now() - last < 24 * 3600 * 1e3) return { ok: true, skipped: true, count: domains ? domains.size : 0 };
      const r = await fetchFeed();
      if (manual && r && typeof r === "object") r.manual = true;
      return r;
    }
    function hit(host) {
      return domainHit(domains, host);
    }
    async function stat() {
      return { count: domains ? domains.size : 0, updated: meta && meta.updated || 0 };
    }
    function release2() {
      domains = null;
      meta = null;
    }
    function notify(r) {
      e.broadcast({ type: "sf-openphish-updated", result: r || { ok: true } });
    }
    return {
      id: "openphish",
      kind: "domain",
      settingsKey: "openphish",
      notifyType: "sf-openphish-updated",
      load,
      update,
      hit,
      stat,
      release: release2,
      notify
    };
  }

  // src/app/intel/sources/phishdestroy.js
  var PD_FEED_SOURCES = [
    "https://cdn.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt",
    "https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt",
    "https://raw.githubusercontent.com/phishdestroy/destroylist/main/list.txt",
    "https://fastly.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt",
    "https://gcore.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt",
    "https://testingcf.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt",
    "https://gh-proxy.com/https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt"
  ];
  var LIST_KEY2 = "sfPhishDestroyDomains";
  var META_KEY2 = "sfPhishDestroyMeta";
  var TIMEOUT_MS2 = 4e4;
  function createPhishDestroy(env) {
    const e = env;
    let domains = null;
    let meta = null;
    async function load() {
      try {
        const r = await new Promise(function(res) {
          e.storage.local.get({ [LIST_KEY2]: "", [META_KEY2]: null }, res);
        });
        const raw = typeof r[LIST_KEY2] === "string" ? r[LIST_KEY2] : "";
        domains = new Set(raw ? raw.split("\n") : []);
        meta = r[META_KEY2] || { updated: 0, count: domains.size, error: "" };
      } catch (err) {
        domains = /* @__PURE__ */ new Set();
        meta = { updated: 0, count: 0, error: "" };
      }
      return domains;
    }
    async function fetchFeed() {
      const failures = [];
      for (const src of PD_FEED_SOURCES) {
        try {
          const ctrl = new e.AbortController();
          const to = e.setTimeout(function() {
            try {
              ctrl.abort();
            } catch (_) {
            }
          }, TIMEOUT_MS2);
          let res;
          try {
            res = await e.fetch(src, { method: "GET", cache: "no-store", signal: ctrl.signal, redirect: "follow" });
          } finally {
            e.clearTimeout(to);
          }
          if (!res.ok) throw new Error("HTTP " + res.status);
          const text = await res.text();
          const arr = parseDomainLines(text);
          if (arr.length === 0) throw new Error(e.t("内容非名单（无可解析域名）", "Not a domain list (no domains could be parsed)"));
          const m = { updated: e.now(), count: arr.length, error: "", source: src };
          await new Promise(function(res2) {
            e.storage.local.set({
              [LIST_KEY2]: arr.join("\n"),
              // 压成字符串落盘，省配额
              [META_KEY2]: m
            }, res2);
          });
          domains = new Set(arr);
          meta = m;
          return { ok: true, count: arr.length, source: src };
        } catch (err) {
          const host = (function() {
            try {
              return new URL(src).host;
            } catch (_) {
              return src;
            }
          })();
          failures.push(host + ": " + (err && err.message || String(err)));
        }
      }
      const brief = failures.map(function(s) {
        return s.replace("Failed to fetch", e.t("网络不可达", "Network unreachable"));
      }).join(e.t("；", "; "));
      const errMsg = brief || e.t("所有更新源均失败", "All update sources failed");
      try {
        meta = { updated: e.now(), count: domains ? domains.size : 0, error: errMsg };
        await new Promise(function(res) {
          e.storage.local.set({ [META_KEY2]: meta }, res);
        });
      } catch (_) {
      }
      return { ok: false, error: errMsg, attempts: failures.length };
    }
    async function update(force) {
      const manual = force === true;
      const s = await e.getSettings();
      if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: "master-off" };
      const pd = s && s.phishdestroy || {};
      if (!manual && !pd.enabled) return { ok: false, skipped: true, reason: "list-off" };
      let last = meta && meta.updated || 0;
      if (!last) {
        const m = await new Promise(function(res) {
          e.storage.local.get({ [META_KEY2]: { updated: 0 } }, res);
        });
        last = m[META_KEY2] && m[META_KEY2].updated || 0;
        if (!meta && m[META_KEY2]) meta = m[META_KEY2];
      }
      if (!manual && e.now() - last < 24 * 3600 * 1e3) return { ok: true, skipped: true, count: domains ? domains.size : 0 };
      const r = await fetchFeed();
      if (manual && r && typeof r === "object") r.manual = true;
      return r;
    }
    function hit(host) {
      return domainHit(domains, host);
    }
    async function stat() {
      return { count: domains ? domains.size : 0, updated: meta && meta.updated || 0 };
    }
    function release2() {
      domains = null;
      meta = null;
    }
    function notify(r) {
      e.broadcast({ type: "sf-phishdestroy-updated", result: r || { ok: true } });
    }
    return {
      id: "phishdestroy",
      kind: "domain",
      settingsKey: "phishdestroy",
      notifyType: "sf-phishdestroy-updated",
      load,
      update,
      hit,
      stat,
      release: release2,
      notify
    };
  }

  // src/app/intel/sources/hagezi.js
  function hgFeedSources(variant) {
    const file = variant === "medium" ? "tif.medium.txt" : "tif.txt";
    return [
      "https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/" + file,
      "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/adblock/" + file,
      "https://fastly.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/" + file,
      "https://gcore.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/" + file,
      "https://testingcf.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/" + file,
      "https://gh-proxy.com/https://raw.githubusercontent.com/hagezi/dns-blocklists/main/adblock/" + file
    ];
  }
  var HG_EXPECTED_BYTES = { full: 37649904, medium: 6934911 };
  var HG_META_KEY = "sfHaGeZiTifMeta";
  var HG_LEGACY_KEYS = ["sfHaGeZiTifHashes"];
  var HG_IDB_KEY = "hagezi-tif";
  var HG_BITS_PER_ENTRY = 22;
  var HG_K = 15;
  function createHaGeZi(env) {
    const e = env;
    let bits = null;
    let m = 0;
    let count = 0;
    let meta = null;
    let updating = false;
    let loadTried = false;
    const H = { h1: 0, h2: 0 };
    function bloomTestRange(s, start, end) {
      if (!bits || !m) return false;
      hashInto(H, s, start, end);
      return bloomTestAt(bits, m, HG_K, H.h1, H.h2);
    }
    function hit(host) {
      if (!bits || !m) return false;
      return domainHitWith(host, function(d) {
        return bloomTestRange(d, 0, d.length);
      });
    }
    async function buildFilter(text) {
      const src = String(text);
      const len = src.length;
      let expect = 0;
      const head = src.slice(0, Math.min(len, 4096));
      const mm = head.match(/Number of entries:\s*([\d,]+)/i);
      if (mm) expect = parseInt(mm[1].replace(/,/g, ""), 10) || 0;
      const n = expect > 0 ? expect : 2e6;
      const mBits = Math.ceil(n * HG_BITS_PER_ENTRY / 8) * 8;
      const outBits = new Uint8Array(mBits >>> 3);
      let hitCount = 0;
      let start = 0;
      let lastYield = 0;
      for (let i = 0; i <= len; i++) {
        if (i !== len && src.charCodeAt(i) !== 10) continue;
        const s0 = start;
        start = i + 1;
        if (i - lastYield > 4e6) {
          lastYield = i;
          await new Promise(function(r) {
            e.setTimeout(r, 0);
          });
        }
        let p = s0;
        while (p < i && (src.charCodeAt(p) === 32 || src.charCodeAt(p) === 9 || src.charCodeAt(p) === 13)) p++;
        if (p >= i) continue;
        const c0 = src.charCodeAt(p);
        if (c0 === 33 || c0 === 35 || c0 === 91 || c0 === 47 || c0 === 64) continue;
        if (c0 !== 124 || src.charCodeAt(p + 1) !== 124) continue;
        p += 2;
        let stop = p, dot = -1, bad = false, lastDot = -1;
        for (; stop < i; stop++) {
          const c = src.charCodeAt(stop);
          if (c === 94 || c === 36 || c === 47 || c === 124) break;
          if (c === 46) {
            dot = stop;
            lastDot = stop;
          } else if (c >= 97 && c <= 122 || c >= 65 && c <= 90 || c >= 48 && c <= 57 || c === 45) {
          } else {
            bad = true;
            break;
          }
        }
        if (bad || dot < 0) continue;
        let end = stop;
        if (src.charCodeAt(end - 1) === 46) end--;
        if (end - p < 4) continue;
        if (end - lastDot - 1 < 2) continue;
        hashInto(H, src, p, end);
        bloomSetAt(outBits, mBits, HG_K, H.h1, H.h2);
        hitCount++;
      }
      return { bits: outBits, m: mBits, count: hitCount };
    }
    async function load(force) {
      if (bits && !force) return true;
      if (loadTried && !force) return false;
      loadTried = true;
      try {
        const rec = await e.idb.get(HG_IDB_KEY);
        if (rec && rec.bits && rec.m) {
          bits = new Uint8Array(rec.bits);
          m = rec.m;
          count = rec.count || 0;
          return true;
        }
      } catch (err) {
      }
      if (!bits) {
        try {
          await new Promise(function(r) {
            e.storage.local.remove(HG_LEGACY_KEYS, r);
          });
          const cur = await new Promise(function(r) {
            e.storage.local.get({ [HG_META_KEY]: null }, r);
          });
          const mt = cur[HG_META_KEY];
          if (mt && mt.updated && !(mt.error && mt.lastAttempt)) {
            await new Promise(function(r) {
              e.storage.local.set({
                [HG_META_KEY]: { updated: 0, count: 0, error: e.t("旧版名单已被移除，请重新更新", "The legacy list was removed; please update again") }
              }, r);
            });
          }
        } catch (err) {
        }
      }
      return false;
    }
    function notifyProgress(received, total, expected, stage) {
      e.broadcast({ type: "sf-hagezi-progress", received, total, expected: expected || 0, stage: stage || "download" });
    }
    async function readBodyWithProgress(res, variant) {
      try {
        if (!res || !res.body || typeof res.body.getReader !== "function") return await res.text();
        const hdr = function(n) {
          try {
            return res.headers && res.headers.get && res.headers.get(n) || "";
          } catch (_) {
            return "";
          }
        };
        const expected = HG_EXPECTED_BYTES[variant === "medium" ? "medium" : "full"] || 0;
        let total = Number(hdr("content-length") || 0);
        if (!(total > 0) || /gzip|br|deflate/i.test(hdr("content-encoding"))) total = 0;
        if (total && expected && total < expected * 0.6) total = 0;
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0, lastNotify = 0;
        for (; ; ) {
          const step = await reader.read();
          if (step.done) break;
          const v = step.value;
          chunks.push(v);
          received += v.length;
          if (total && received > total * 1.02) total = 0;
          if (received - lastNotify >= 4 * 1024 * 1024) {
            lastNotify = received;
            notifyProgress(received, total, expected);
          }
        }
        notifyProgress(received, total, expected);
        const all = new Uint8Array(received);
        let off = 0;
        for (let i = 0; i < chunks.length; i++) {
          all.set(chunks[i], off);
          off += chunks[i].length;
        }
        return new e.TextDecoder("utf-8").decode(all);
      } catch (err) {
        return await res.text();
      }
    }
    async function fetchFeed(variant) {
      const failures = [];
      const startedAt = e.now();
      const sources = hgFeedSources(variant);
      for (let si = 0; si < sources.length; si++) {
        const src = sources[si];
        if (e.now() - startedAt > 24e4) {
          failures.push(e.t("已超过本次更新总时限（4 分钟）", "Overall update time limit exceeded (4 minutes)"));
          break;
        }
        try {
          const ctrl = new e.AbortController();
          const to = e.setTimeout(function() {
            try {
              ctrl.abort();
            } catch (_) {
            }
          }, 9e4);
          let res;
          try {
            res = await e.fetch(src, { method: "GET", cache: "no-store", signal: ctrl.signal, redirect: "follow" });
          } finally {
            e.clearTimeout(to);
          }
          if (!res.ok) throw new Error("HTTP " + res.status);
          notifyProgress(0, 0, 0);
          const text = await readBodyWithProgress(res, variant);
          notifyProgress(text.length, 0, 0, "build");
          const built = await buildFilter(text);
          if (!built.count) throw new Error(e.t("内容非名单（未解析到 ||domain^ 规则）", "Not a domain list (no ||domain^ rules found)"));
          await e.idb.put(HG_IDB_KEY, { bits: built.bits.buffer, m: built.m, count: built.count, updated: e.now(), source: src });
          bits = built.bits;
          m = built.m;
          count = built.count;
          const mt = { updated: e.now(), count: built.count, bytes: text.length, error: "", source: src, variant: variant || "full" };
          meta = mt;
          await new Promise(function(r) {
            e.storage.local.set({ [HG_META_KEY]: mt }, r);
          });
          try {
            e.storage.local.remove(HG_LEGACY_KEYS);
          } catch (err) {
          }
          return { ok: true, count: built.count, source: src, bytes: text.length, ms: e.now() - startedAt };
        } catch (err) {
          const h = (function() {
            try {
              return new URL(src).host;
            } catch (_) {
              return src;
            }
          })();
          failures.push(h + ": " + (err && err.message || String(err)));
        }
      }
      const brief = failures.map(function(s) {
        return s.replace("Failed to fetch", e.t("网络不可达", "Network unreachable"));
      }).join(e.t("；", "; "));
      const errMsg = brief || e.t("所有更新源均失败", "All update sources failed");
      try {
        const prev = meta && meta.updated || 0;
        meta = { updated: prev, count, error: errMsg, lastAttempt: e.now() };
        await new Promise(function(r) {
          e.storage.local.set({ [HG_META_KEY]: meta }, r);
        });
      } catch (_) {
      }
      return { ok: false, error: errMsg, attempts: failures.length };
    }
    async function update(force) {
      if (updating) return { ok: false, skipped: true, busy: true };
      const manual = force === true;
      const s = await e.getSettings();
      if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: "master-off" };
      const hg = s && s.hagezi || {};
      if (!manual && !hg.enabled) return { ok: false, skipped: true, reason: "list-off" };
      let mt = meta;
      if (!mt || !mt.updated && !mt.lastAttempt) {
        try {
          mt = await new Promise(function(r) {
            e.storage.local.get({ [HG_META_KEY]: { updated: 0 } }, function(o) {
              r(o[HG_META_KEY] || { updated: 0 });
            });
          });
        } catch (err) {
          mt = { updated: 0 };
        }
        meta = mt;
      }
      const last = mt && mt.updated || 0;
      const lastTry = mt && mt.lastAttempt || 0;
      if (!manual) {
        if (e.now() - last < 24 * 3600 * 1e3) return { ok: true, skipped: true, count };
        if (lastTry && e.now() - lastTry < 30 * 60 * 1e3) return { ok: false, skipped: true, reason: "retry-cooling" };
      }
      const variant = hg.variant === "medium" ? "medium" : "full";
      updating = true;
      try {
        const r = await fetchFeed(variant);
        if (manual && r && typeof r === "object") r.manual = true;
        return r;
      } finally {
        updating = false;
      }
    }
    async function stat() {
      if (!meta) {
        try {
          meta = await new Promise(function(res) {
            e.storage.local.get({ [HG_META_KEY]: { updated: 0 } }, function(o) {
              res(o[HG_META_KEY] || { updated: 0 });
            });
          });
        } catch (err) {
        }
      }
      return { count, updated: meta && meta.updated || 0 };
    }
    function release2() {
      bits = null;
      meta = null;
      count = 0;
      loadTried = false;
    }
    function notify(r) {
      e.broadcast({ type: "sf-hagezi-updated", result: r || { ok: true } });
    }
    return {
      id: "hagezi",
      kind: "bloom",
      settingsKey: "hagezi",
      notifyType: "sf-hagezi-updated",
      load,
      update,
      hit,
      stat,
      release: release2,
      notify
    };
  }

  // src/app/intel/sources/adblock.js
  var ADBLOCK_LISTS = {
    badware: {
      id: "badware",
      name: "uBlock Origin - Badware risks",
      idbKey: "adlist-ubadware",
      metaKey: "sfUBlockBadwareMeta",
      expectBytes: 273771,
      // 直链优先，镜像兜底（raw 被墙时走 jsDelivr，再不行走文件反代）
      sources: [
        "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt",
        "https://cdn.jsdelivr.net/gh/uBlockOrigin/uAssetsCDN@main/filters/badware.txt",
        "https://fastly.jsdelivr.net/gh/uBlockOrigin/uAssetsCDN@main/filters/badware.txt",
        "https://gh-proxy.com/https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt"
      ]
    },
    dsam: {
      id: "dsam",
      name: "Dandelion Sprout's Anti-Malware List",
      idbKey: "adlist-dsam",
      metaKey: "sfDandelionAntiMalwareMeta",
      expectBytes: 445662,
      sources: [
        "https://raw.githubusercontent.com/DandelionSprout/adfilt/master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
        // 用户给的「镜像」是 github.com/.../blob/... 网页地址，返回的是 HTML 而不是名单，
        // 直接解析会把整页 HTML 当名单 → 这里改用等价的可直接读取镜像（jsDelivr CDN）。
        "https://cdn.jsdelivr.net/gh/DandelionSprout/adfilt@master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
        "https://fastly.jsdelivr.net/gh/DandelionSprout/adfilt@master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
        "https://gh-proxy.com/https://raw.githubusercontent.com/DandelionSprout/adfilt/master/Dandelion%20Sprout's%20Anti-Malware%20List.txt"
      ]
    }
  };
  var ADL_BITS_PER_ENTRY = 16;
  var ADL_K = 11;
  function scanSiteHosts(src, sink) {
    const len = src.length;
    let scanCount = 0, start = 0;
    for (let i = 0; i <= len; i++) {
      if (i !== len && src.charCodeAt(i) !== 10) continue;
      const s0 = start;
      start = i + 1;
      let p = s0;
      while (p < i && (src.charCodeAt(p) === 32 || src.charCodeAt(p) === 9 || src.charCodeAt(p) === 13)) p++;
      if (p >= i) continue;
      if (src.charCodeAt(p) !== 124 || src.charCodeAt(p + 1) !== 124) continue;
      p += 2;
      let e = p, lastDot = -1, bad = false, stop = 0;
      for (; e < i; e++) {
        const c = src.charCodeAt(e);
        if (c === 94 || c === 36 || c === 47 || c === 124) {
          stop = c;
          break;
        }
        if (c === 46) lastDot = e;
        else if (c >= 97 && c <= 122 || c >= 65 && c <= 90 || c >= 48 && c <= 57 || c === 45) {
        } else {
          bad = true;
          break;
        }
      }
      if (bad || lastDot < 0) continue;
      if (stop === 47) continue;
      let end = e;
      if (src.charCodeAt(end - 1) === 46) end--;
      if (end - p < 4) continue;
      if (end - lastDot - 1 < 2) continue;
      if (sink) sink(p, end);
      scanCount++;
    }
    return scanCount;
  }
  function createAdBlockList(env, cfg) {
    const e = env;
    let bits = null, m = 0, count = 0, meta = null, updating = false, loadTried = false;
    const H = { h1: 0, h2: 0 };
    function bloomTestRange(s, start, end) {
      if (!bits || !m) return false;
      hashInto(H, s, start, end);
      return bloomTestAt(bits, m, ADL_K, H.h1, H.h2);
    }
    function hit(host) {
      if (!bits || !m) return false;
      return domainHitWith(host, function(d) {
        return bloomTestRange(d, 0, d.length);
      });
    }
    async function buildBloom(text) {
      const src = String(text);
      const n = scanSiteHosts(src, null) || 1;
      const mBits = Math.max(64, Math.ceil(n * ADL_BITS_PER_ENTRY / 8) * 8);
      const outBits = new Uint8Array(mBits >>> 3);
      let hitCount = 0;
      scanSiteHosts(src, function(p, end) {
        hashInto(H, src, p, end);
        bloomSetAt(outBits, mBits, ADL_K, H.h1, H.h2);
        hitCount++;
      });
      await new Promise(function(r) {
        e.setTimeout(r, 0);
      });
      return { bits: outBits, m: mBits, count: hitCount };
    }
    async function load(force) {
      if (bits && !force) return true;
      if (loadTried && !force) return false;
      loadTried = true;
      try {
        const rec = await e.idb.get(cfg.idbKey);
        if (rec && rec.bits && rec.m) {
          bits = new Uint8Array(rec.bits);
          m = rec.m;
          count = rec.count || 0;
          return true;
        }
      } catch (err) {
      }
      return false;
    }
    function notifyProgress(received, total, stage) {
      e.broadcast({ type: "sf-adlist-progress", id: cfg.id, received, total, stage: stage || "download" });
    }
    async function fetchFeed() {
      const failures = [];
      const startedAt = e.now();
      for (let si = 0; si < cfg.sources.length; si++) {
        const src = cfg.sources[si];
        if (e.now() - startedAt > 18e4) {
          failures.push(e.t("已超过本次更新时限（3 分钟）", "Update time limit exceeded (3 minutes)"));
          break;
        }
        try {
          const ctrl = new e.AbortController();
          const to = e.setTimeout(function() {
            try {
              ctrl.abort();
            } catch (_) {
            }
          }, 6e4);
          let res;
          try {
            res = await e.fetch(src, { method: "GET", cache: "no-store", signal: ctrl.signal, redirect: "follow" });
          } finally {
            e.clearTimeout(to);
          }
          if (!res.ok) throw new Error("HTTP " + res.status);
          notifyProgress(0, 0);
          const text = await res.text();
          const built = await buildBloom(text);
          if (!built.count) throw new Error(e.t("内容非名单（未解析到 ||domain^ 规则）", "Not a domain list (no ||domain^ rules found)"));
          await e.idb.put(cfg.idbKey, { bits: built.bits.buffer, m: built.m, count: built.count, updated: e.now(), source: src });
          bits = built.bits;
          m = built.m;
          count = built.count;
          const mt = { updated: e.now(), count: built.count, bytes: text.length, error: "", source: src };
          meta = mt;
          await new Promise(function(r) {
            e.storage.local.set({ [cfg.metaKey]: mt }, r);
          });
          notifyProgress(text.length, text.length, "done");
          return { ok: true, count: built.count, source: src, bytes: text.length, ms: e.now() - startedAt };
        } catch (err) {
          const h = (function() {
            try {
              return new URL(src).host;
            } catch (_) {
              return src;
            }
          })();
          failures.push(h + ": " + (err && err.message || String(err)));
        }
      }
      const brief = failures.map(function(s) {
        return s.replace("Failed to fetch", e.t("网络不可达", "Network unreachable"));
      }).join(e.t("；", "; "));
      const errMsg = brief || e.t("所有更新源均失败", "All update sources failed");
      try {
        const prev = meta && meta.updated || 0;
        meta = { updated: prev, count, error: errMsg, lastAttempt: e.now() };
        await new Promise(function(r) {
          e.storage.local.set({ [cfg.metaKey]: meta }, r);
        });
      } catch (_) {
      }
      return { ok: false, error: errMsg, attempts: failures.length };
    }
    async function update(force) {
      if (updating) return { ok: false, skipped: true, busy: true };
      const manual = force === true;
      const s = await e.getSettings();
      if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: "master-off" };
      const cfgUser = s && s[cfg.id] || {};
      if (!manual && !cfgUser.enabled) return { ok: false, skipped: true, reason: "list-off" };
      if (!meta) {
        try {
          meta = await new Promise(function(r) {
            e.storage.local.get({ [cfg.metaKey]: { updated: 0 } }, function(o) {
              r(o[cfg.metaKey] || { updated: 0 });
            });
          });
        } catch (err) {
          meta = { updated: 0 };
        }
      }
      const last = meta && meta.updated || 0;
      const lastTry = meta && meta.lastAttempt || 0;
      if (!manual) {
        if (e.now() - last < 24 * 3600 * 1e3) return { ok: true, skipped: true, count };
        if (lastTry && e.now() - lastTry < 30 * 60 * 1e3) return { ok: false, skipped: true, reason: "retry-cooling" };
      }
      updating = true;
      try {
        const r = await fetchFeed();
        if (manual && r && typeof r === "object") r.manual = true;
        return r;
      } finally {
        updating = false;
      }
    }
    async function stat() {
      if (!meta) {
        try {
          meta = await new Promise(function(res) {
            e.storage.local.get({ [cfg.metaKey]: { updated: 0 } }, function(o) {
              res(o[cfg.metaKey] || { updated: 0 });
            });
          });
        } catch (err) {
        }
      }
      return { count, updated: meta && meta.updated || 0 };
    }
    function release2() {
      bits = null;
      m = 0;
      count = 0;
      meta = null;
      loadTried = false;
    }
    function notify(r) {
      e.broadcast({ type: "sf-adlist-updated", id: cfg.id, result: r || { ok: true } });
    }
    return {
      id: cfg.id,
      kind: "adblock",
      settingsKey: cfg.id,
      notifyType: "sf-adlist-updated",
      load,
      update,
      hit,
      stat,
      release: release2,
      notify
    };
  }

  // src/app/download/index.js
  var download_exports = {};
  __export(download_exports, {
    MAIN_FACTS: () => MAIN_FACTS,
    SOURCE_FACTS: () => SOURCE_FACTS,
    createAllowNotifier: () => createAllowNotifier,
    createAllowedBook: () => createAllowedBook,
    createArchiveRangeProbe: () => createArchiveRangeProbe,
    createAuthStore: () => createAuthStore,
    createAutoBlocker: () => createAutoBlocker,
    createBlockStat: () => createBlockStat,
    createCanceller: () => createCanceller,
    createConfirmFlow: () => createConfirmFlow,
    createDlNotifier: () => createDlNotifier,
    createEraser: () => createEraser,
    createExpireFlow: () => createExpireFlow,
    createHoldDeadlines: () => createHoldDeadlines,
    createIntake: () => createIntake,
    createOnCreatedHandler: () => createOnCreatedHandler,
    createPauser: () => createPauser,
    createSaveProbe: () => createSaveProbe,
    createSiteFirstStore: () => createSiteFirstStore,
    factKeys: () => factKeys
  });

  // src/app/download/stat.js
  function createBlockStat(p) {
    const storage = p.storage;
    function bumpOnce() {
      try {
        storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, function(r) {
          const stats = r.stats || { warnings: 0, blocks: 0, recent: [] };
          stats.blocks = (stats.blocks || 0) + 1;
          storage.local.set({ stats });
        });
      } catch (e) {
      }
    }
    return { bumpOnce };
  }

  // src/app/download/notify.js
  function createDlNotifier(p) {
    const tabs = p.tabs;
    const runtime = p.runtime;
    function tabMsg(tabId, msg) {
      if (tabId == null) return;
      try {
        tabs.sendMessage(tabId, msg, function() {
          void runtime.lastError;
        });
      } catch (e) {
      }
    }
    function each(tabIds, fn) {
      (tabIds || []).filter(function(t) {
        return t != null && t >= 0;
      }).forEach(fn);
    }
    function blockHint(tabId, host, filename, reason) {
      tabMsg(tabId, {
        type: reason === "analysis" ? "sf-dl-checking" : "sf-auto-dl-blocked",
        host,
        filename: filename || "",
        reason: reason || "auto"
      });
    }
    function takenOverSimple(tabId, host, filename, stage) {
      const msg = { type: "sf-dl-taken-over", host, filename };
      if (stage) msg.stage = stage;
      tabMsg(tabId, msg);
    }
    function takenOver(tabIds, host, url, filename, stage) {
      each(tabIds, function(tid) {
        tabMsg(tid, {
          type: "sf-dl-taken-over",
          host,
          url,
          filename,
          stage: stage || "cancel-failed"
        });
      });
    }
    function exeConfirm(tabId, payload) {
      tabMsg(tabId, {
        type: "sf-exe-confirm",
        url: payload.url || "",
        host: payload.host || "",
        filename: payload.filename || "",
        reason: payload.reason || "guard",
        // 前台据此加一句「这是该站第一次下载可执行文件」的说明
        siteFirst: !!payload.siteFirst
      });
    }
    function allowNote(tabId, host, filename, reason) {
      tabMsg(tabId, { type: "sf-allow-note", host, filename, reason });
    }
    function holdExpired(tabId, host, filename, stage) {
      tabMsg(tabId, {
        type: "sf-dl-timeout-cancelled",
        host,
        filename: filename || "",
        stage: stage || "cancelled"
      });
    }
    function learned(tabIds, host, via) {
      each(tabIds, function(tid) {
        try {
          tabMsg(tid, { type: "sf-dl-learned", host, via });
        } catch (e) {
        }
      });
    }
    function blocked(tabIds, host, url, filename, extBlock) {
      each(tabIds, function(tid) {
        try {
          tabMsg(tid, {
            type: extBlock ? "sf-dl-ext-blocked" : "sf-download-blocked",
            host,
            url,
            filename
          });
        } catch (e) {
        }
      });
    }
    return {
      tabMsg,
      blockHint,
      takenOverSimple,
      takenOver,
      exeConfirm,
      allowNote,
      holdExpired,
      learned,
      blocked
    };
  }

  // src/app/download/erase.js
  function createEraser(p) {
    const downloads = p.downloads;
    const runtime = p.runtime;
    const setTimeout2 = p.setTimeout;
    function eraseOnly(id) {
      let tries = 0;
      const wipe = function() {
        tries++;
        try {
          downloads.erase({ id }, function() {
            const err = runtime.lastError;
            if (err && tries < 5) setTimeout2(wipe, 350);
          });
        } catch (e) {
        }
      };
      setTimeout2(wipe, 300);
    }
    function cancelAndErase(id) {
      try {
        downloads.cancel(id);
      } catch (e) {
      }
      eraseOnly(id);
    }
    return { cancelAndErase, eraseOnly };
  }

  // src/app/download/pause.js
  function createPauser(p) {
    const downloads = p.downloads;
    const runtime = p.runtime;
    const cancelAndErase = p.cancelAndErase;
    function pause(id, cb) {
      cb = cb || function() {
      };
      if (id == null) {
        cb(false, null);
        return;
      }
      let done = false;
      const finish = function(ok, it) {
        if (!done) {
          done = true;
          cb(ok, it || null);
        }
      };
      const check = function() {
        try {
          downloads.search({ id }, function(items) {
            const it = items && items[0];
            if (!it) {
              finish(false, null);
              return;
            }
            if (it.state !== "in_progress") {
              finish(false, it);
              return;
            }
            if (it.paused) {
              finish(true, it);
              return;
            }
            cancelAndErase(id);
            finish(false, it);
          });
        } catch (e) {
          finish(false, null);
        }
      };
      try {
        downloads.pause(id, function() {
          if (runtime.lastError) {
            check();
            return;
          }
          finish(true, null);
        });
      } catch (e) {
        check();
      }
    }
    function resume(id, cb) {
      cb = cb || function() {
      };
      if (id == null) {
        cb(false, null);
        return;
      }
      try {
        downloads.search({ id }, function(items) {
          const it = items && items[0];
          if (!it || it.state !== "in_progress") {
            cb(false, it || null);
            return;
          }
          if (!it.paused) {
            cb(true, it);
            return;
          }
          try {
            downloads.resume(id, function() {
              const err = runtime.lastError;
              cb(!err, it);
            });
          } catch (e) {
            cb(false, it);
          }
        });
      } catch (e) {
        cb(false, null);
      }
    }
    return { pause, resume };
  }

  // src/app/download/block.js
  function createAutoBlocker(p) {
    const cancelAndErase = p.cancelAndErase;
    const notify = p.notify;
    const stat = p.stat;
    const hostOf2 = p.hostOf;
    const log = p.log || function() {
    };
    function block(item, tabId, reason) {
      const host = hostOf2(item.url);
      const why = reason || "auto";
      const announceBlocked = function() {
        try {
          if (tabId != null && tabId >= 0) {
            notify.blockHint(tabId, host, item.filename, why);
          }
        } catch (e) {
        }
        stat.bumpOnce();
        log("[auto-dl] 已拦截自动下载（" + why + "）：" + item.url);
      };
      const announceTakenOver = function(stage) {
        try {
          const fn = notify.takenOver;
          if (typeof fn === "function") {
            fn([tabId], host, item.url, item.filename || "", stage);
          }
        } catch (e) {
        }
        log("[auto-dl] 取消未生效（条目已被下载器接管或已完成），未计拦截：" + (stage || "") + " " + item.url);
      };
      const downloads = p.downloads;
      const runtime = p.runtime;
      const eraseOnly = p.eraseOnly;
      if (!downloads || !runtime || typeof downloads.cancel !== "function" || typeof eraseOnly !== "function") {
        cancelAndErase(item.id);
        announceBlocked();
        return;
      }
      try {
        downloads.cancel(item.id, function() {
          const err = runtime.lastError;
          if (!err) {
            try {
              eraseOnly(item.id);
            } catch (e) {
            }
            announceBlocked();
            return;
          }
          try {
            downloads.search({ id: item.id }, function(items) {
              try {
                const it = items && items[0];
                if (!it) {
                  announceTakenOver("gone");
                  return;
                }
                if (it.state === "complete") {
                  announceTakenOver("complete");
                  return;
                }
                if (it.state === "interrupted") {
                  try {
                    eraseOnly(item.id);
                  } catch (e) {
                  }
                  announceBlocked();
                  return;
                }
                announceTakenOver("cancel-failed");
              } catch (e) {
                announceTakenOver("cancel-failed");
              }
            });
          } catch (e) {
            announceTakenOver("cancel-failed");
          }
        });
      } catch (e) {
        announceTakenOver("throw");
      }
    }
    return { block };
  }

  // src/app/download/confirm.js
  function createConfirmFlow(p) {
    const notify = p.notify;
    const auth = p.auth;
    const stat = p.stat;
    const log = p.log || function() {
    };
    const now = p.now || function() {
      return Date.now();
    };
    function confirm(item, tabId, reason, siteKey) {
      const host = p.hostOf(item.url) || "";
      const filename = item.filename || p.fileOfUrl(item.url) || "";
      p.pauseDownload(item.id, function(pausedOk, pausedItem) {
        const tid = tabId != null && tabId >= 0 ? tabId : p.dlUiTab(item);
        if (!pausedOk) {
          const st = pausedItem && pausedItem.state;
          const stage = st === "complete" ? "complete" : st === "interrupted" ? "interrupted" : st === "in_progress" ? "unpaused" : "";
          try {
            if (tid != null && tid >= 0) {
              notify.takenOverSimple(tid, host, filename, stage);
            }
          } catch (e) {
          }
          log("[auto-dl] 下载未能暂停（" + (stage || "taken-over") + "），未弹确认条：" + item.url);
          return;
        }
        if (tid != null && tid >= 0) {
          try {
            auth.setPending(tid, {
              // 记住这条被暂停的下载 id —— 「继续下载」时直接 resume 它，而不是用 URL 重发一次请求
              id: typeof item.id === "number" ? item.id : null,
              url: item.url || "",
              filename,
              host,
              origin: p.originOfUrl(p.lastTopUrl[tid] || ""),
              siteKey: siteKey || p.siteKeyOfItem(item),
              at: now()
            });
            p.authPersist();
          } catch (e) {
          }
        }
        if (tid != null && tid >= 0 && p.hold && item.id != null) {
          try {
            p.hold.arm({
              id: item.id,
              tabId: tid,
              host,
              filename,
              url: item.url || "",
              siteKey: siteKey || ""
            }, 3e4);
          } catch (e) {
          }
        }
        if (tid != null && tid >= 0) {
          try {
            notify.exeConfirm(tid, {
              url: item.url || "",
              host,
              filename,
              reason: reason || "guard",
              // 前台据此加一句「这是该站第一次下载可执行文件」的说明
              siteFirst: !!siteKey
            });
          } catch (e) {
          }
        } else {
          p.desktopPaused({ downloadId: item.id, host, filename });
        }
        stat.bumpOnce();
        log("[auto-dl] 已暂停高危下载待确认（" + (reason || "guard") + "）：" + item.url);
      });
    }
    return { confirm };
  }

  // src/app/download/cancel.js
  function createCanceller(p) {
    const downloads = p.downloads;
    const runtime = p.runtime;
    const storage = p.storage;
    const notify = p.notify;
    const learn = p.learn;
    const log = p.log || function() {
    };
    function cancelDownload(id, host, tabIds, url, filename, extBlock) {
      try {
        Promise.resolve(learn(url, { filename, from: host })).then(function(learned) {
          if (!learned) return;
          notify.learned(tabIds, learned, "goto-decode");
        }).catch(function() {
        });
      } catch (e) {
      }
      const afterCancel = function(blocked, why) {
        if (!blocked) {
          notify.takenOver(tabIds, host, url, filename, why);
          log("[dl] 取消未生效（条目已被下载器接管或已完成），未计拦截：" + (why || "") + " " + url);
          return;
        }
        try {
          storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, function(r) {
            const stats = r.stats || { warnings: 0, blocks: 0, recent: [] };
            stats.blocks += 1;
            storage.local.set({ stats });
          });
        } catch (e) {
        }
        notify.blocked(tabIds, host, url, filename, extBlock);
      };
      try {
        downloads.cancel(id, function() {
          const err = runtime.lastError;
          if (!err) {
            afterCancel(true);
            return;
          }
          try {
            downloads.search({ id }, function(items) {
              const it = items && items[0];
              if (!it) {
                afterCancel(false, "gone");
                return;
              }
              if (it.state === "complete") {
                afterCancel(false, "complete");
                return;
              }
              if (it.state === "interrupted") {
                afterCancel(true);
                return;
              }
              afterCancel(false, "cancel-failed");
            });
          } catch (e) {
            afterCancel(false, "search-failed");
          }
        });
      } catch (e) {
        afterCancel(false, "throw");
      }
    }
    return { cancelDownload };
  }

  // src/app/download/allow-note.js
  function createAllowNotifier(p) {
    const notify = p.notify;
    function notifyAuthAllow(item, tabId, reason) {
      try {
        if (!reason || reason === "page") return;
        const tid = tabId != null && tabId >= 0 ? tabId : p.dlUiTab(item);
        if (tid == null || tid < 0) return;
        notify.allowNote(
          tid,
          p.hostOf(item.url) || "",
          item.filename || p.fileOfUrl(item.url) || "",
          reason
        );
      } catch (e) {
      }
    }
    return { notifyAuthAllow };
  }

  // src/app/download/intake.js
  var MAIN_FACTS = {
    enabledGlobal: "设置 · 总开关（storage.sync）。关掉则整条判定立刻 SKIP",
    autoBlockDownloads: "设置 · 「拦截危险下载」。关掉同样 SKIP（分析闸门不受它影响）",
    dangerMalicious: "Chrome Safe Browsing 的 item.danger（content / url / host 三类任一）",
    host: "下载 URL 的主机名（hostOf）",
    srcHost: "发起下载的页面主机（referer → initiator → 标签页 URL，见 downloadSourceHost）",
    tabId: "item.tabId。网页 JS 匿名触发 / window.open 时常为 -1",
    tierMain: "下载域在「例外优先矩阵」里的档位：bad / exc / 空（六层名单合成）",
    tierSrc: "来源域在同一矩阵里的档位；没有来源时为空串",
    knownBadFilename: "文件名或 URL 命中已知木马化投递物（IOC）",
    trustedDownloadHost: "下载域是可信下载源（官方 / 内置可信 / 用户白名单）",
    cloudWhiteUrl: "下载 URL 或来源 URL 命中云端路径白名单",
    dlBlacklisted: "自动学习的下载黑名单命中下载域",
    extOther: "由其它扩展发起（byExtensionId 存在且不是本扩展）",
    customWhiteHost: "下载域命中用户白名单（customWhite 通配语义）",
    srcOfficialOrWhite: "来源域是官方域名，或在用户白名单里",
    blProtected: "下载域受保护：可信源 / 官方 / 用户白名单，不允许写进学习黑名单",
    highRisk: "高危后缀（exe / msi / scr …，见 isHighRiskFile）。两段共用，不重算"
  };
  var SOURCE_FACTS = {
    host: "下载域（原样复用 mf.host）",
    srcHost: "来源域（原样复用 mf.srcHost）",
    tabId: "item.tabId（原样）",
    highRisk: "高危后缀（原样复用 mf.highRisk）",
    dangerSrcHost: "「发起下载的页面」被判危险时的那个主机（sourceHostOf，含标签页与跳转链两种来源）",
    dangerSrcTabIds: "与 dangerSrcHost 对应的标签页 id 列表（用于取消/提示定位）",
    tainted: "该标签页是否处于跳转链污染态（isTainted）",
    taintedLinkType: "下载 URL 的链接类型（classifyLink）；只对污染态有意义，但纯函数，直接算",
    customWhiteHost: "复用 mf.customWhiteHost",
    cloudWhiteUrl: "复用 mf.cloudWhiteUrl",
    srcOfficialOrWhite: "复用 mf.srcOfficialOrWhite",
    srcSpoof: "来源域是不是仿冒（先排除官方域名，否则 qq.com / www.moonshot.cn 会被误判）",
    sinceNavMs: "距该标签页本次导航提交过了多久（0 表示拿不到导航时间）",
    autoWindowMs: "「抢跑自动下载」的时间窗（AUTO_WINDOW_MS）"
  };
  function factKeys(table) {
    return Object.keys(table || {});
  }
  function createIntake(p) {
    function collectMain(item, settings, host) {
      const srcHost = p.downloadSourceHost(item);
      const srcUrl = p.downloadSourceUrl(item);
      return {
        enabledGlobal: !!settings.enabledGlobal,
        autoBlockDownloads: !!settings.autoBlockDownloads,
        // 免费加成：Chrome 自带 Safe Browsing 已将该下载标记为恶意
        //   （content=文件已知恶意 / url=网址已知恶意 / host=来源主机已知分发恶意二进制）
        //   此判定常在 onCreated 时仍为 safe，云查完成后经 onChanged 返回，见 onChanged 兜底。
        dangerMalicious: p.isMaliciousDanger(item.danger),
        host,
        srcHost,
        tabId: item.tabId,
        // 「例外优先矩阵」逐主机判定（云端例外 > 云端黑名单 > 内置例外 > 内置黑名单 >
        //   用户例外 > 用户黑名单）；例外只豁免它自己那一侧，另一侧仍独立判定。
        tierMain: p.dlListTier(host, item.url, settings),
        tierSrc: srcHost ? p.dlListTier(srcHost, srcUrl, settings) : "",
        knownBadFilename: p.isKnownBadFilename(item.filename) || p.isKnownBadFilename(item.url),
        trustedDownloadHost: p.isTrustedDownloadHost(host, settings),
        cloudWhiteUrl: p.isCloudWhiteUrl(item.url) || !!srcHost && p.isCloudWhiteUrl(srcUrl),
        dlBlacklisted: p.dlBlacklistHas(host),
        extOther: !!item.byExtensionId,
        customWhiteHost: p.hostMatch(host, settings.allowlist, "customWhite"),
        srcOfficialOrWhite: !!srcHost && (p.isOfficialDomain(srcHost) || p.hostMatch(srcHost, settings.allowlist, "customWhite")),
        blProtected: p.dlBlProtected(host, settings),
        highRisk: p.isHighRiskFile(item.url, item)
      };
    }
    function collectSource(item, state, mf) {
      const src = p.sourceHostOf(item, state);
      const t0 = item.tabId && item.tabId >= 0 ? p.navTimeOf(item.tabId) : 0;
      const srcHost = mf.srcHost;
      return {
        host: mf.host,
        srcHost,
        tabId: item.tabId,
        highRisk: mf.highRisk,
        dangerSrcHost: src.host,
        dangerSrcTabIds: src.tabIds,
        tainted: p.isTainted(state, item.tabId),
        // 跳转链兜底只在污染态才用得到，但 classifyLink 无副作用，直接算
        taintedLinkType: p.classifyLink(item.url),
        customWhiteHost: mf.customWhiteHost,
        cloudWhiteUrl: mf.cloudWhiteUrl,
        srcOfficialOrWhite: mf.srcOfficialOrWhite,
        // 先排除官方域名，否则 qq.com / www.moonshot.cn 等含品牌词的官网会被误判仿冒而误拦下载
        srcSpoof: !!srcHost && !p.isOfficialDomain(srcHost) && p.detectSpoof(srcHost),
        sinceNavMs: t0 ? p.now() - t0 : 0,
        autoWindowMs: p.autoWindowMs
      };
    }
    return { collectMain, collectSource };
  }

  // src/app/download/on-created.js
  function createOnCreatedHandler(p) {
    const gate = p.gate;
    const intake = p.intake;
    const guard = p.guard;
    const log = typeof p.log === "function" ? p.log : function() {
    };
    return function onDownloadCreated(item) {
      if (!item || !item.url) return;
      try {
        if (item.tabId != null && item.tabId >= 0 && p.resolverProbe.has(item.tabId)) {
          const probeHitUrl = item.finalUrl && /^https?:/i.test(item.finalUrl) ? item.finalUrl : item.url;
          p.resolverProbe.end(item.tabId, p.parseHost(probeHitUrl), probeHitUrl, "download-blocked");
          p.resolverProbe.cancelAndErase(item.id);
          return;
        }
      } catch (e) {
      }
      if (p.reissued.has(item.url)) {
        p.reissued.clear(item.url);
        return;
      }
      if (p.allowed.isAllowed(item.url, item.tabId)) return;
      if (item.byExtensionId && p.isSelfExtension(item.byExtensionId)) return;
      if (p.allowed.isTempTab(item.tabId)) return;
      if (p.allowed.isSourceReleased(item)) return;
      const host = p.parseHost(item.url);
      p.ready().then(function(r) {
        const settings = r[0];
        if (p.checkAutoDownload(item, settings, item.tabId)) return;
        const warnShared = p.warnSharedPayload(item, settings);
        if (warnShared) {
          log("[dl] warn 页的对象存储高危载荷，补一次确认：" + item.url);
          p.confirmHighRisk(item, warnShared.tabId, "warn-shared", p.siteKeyOfItem(item));
          return;
        }
        const holdTabId = item.tabId != null && item.tabId >= 0 ? item.tabId : gate.analyzingTabOf(item);
        if (settings.enabledGlobal && holdTabId != null && holdTabId >= 0 && gate.isAnalyzing(holdTabId) && !gate.hasPass(item.id)) {
          gate.hold(holdTabId, item);
          return;
        }
        if (gate.hasPass(item.id)) gate.clearPass(item.id);
        if (!settings.enabledGlobal || !settings.autoBlockDownloads) return;
        const mf = intake.collectMain(item, settings, host);
        const mv = guard.judgeMain(mf);
        if (mv.action === guard.BLOCK || mv.action === guard.BLOCK_ASK) {
          p.cancelDownload(item.id, mv.host, mv.tabIds, item.url, item.filename, mv.ask);
          return;
        }
        if (mv.action === guard.SKIP) return;
        p.loadState().then(function(state) {
          const sf = intake.collectSource(item, state, mf);
          const sv = guard.judgeSource(sf);
          if (sv.action === guard.BLOCK) {
            if (sv.taint) p.markTainted(item, sv.host, state);
            p.cancelDownload(item.id, sv.host, sv.tabIds, item.url, item.filename);
            return;
          }
          if (sv.reason === "unattributed") p.noteUnattributed(item);
        });
      });
    };
  }

  // src/app/download/allowed.js
  function createAllowedBook(p) {
    const now = p && p.now || function() {
      return Date.now();
    };
    const ttlMs = p && p.ttlMs || 10 * 60 * 1e3;
    const maxEntries = p && p.maxEntries || 200;
    const book = /* @__PURE__ */ new Map();
    function keyOf(url) {
      try {
        const u = new URL(String(url));
        return (u.hostname || "").toLowerCase() + (u.pathname || "/");
      } catch (e) {
        return "";
      }
    }
    function prune() {
      const t = now();
      book.forEach(function(v, k) {
        if (!v || v.exp <= t) book.delete(k);
      });
    }
    function add(url, tabId) {
      const k = keyOf(url);
      if (!k) return;
      prune();
      if (book.size > maxEntries) book.clear();
      book.set(k, {
        exp: now() + ttlMs,
        tab: tabId != null && tabId >= 0 ? tabId : null
      });
    }
    function has(url, tabId) {
      const k = keyOf(url);
      if (!k) return false;
      const e = book.get(k);
      if (!e) return false;
      if (e.exp <= now()) {
        book.delete(k);
        return false;
      }
      if (e.tab != null && tabId != null && tabId >= 0 && e.tab !== tabId) return false;
      return true;
    }
    return {
      keyOf,
      add,
      has,
      prune,
      size: function() {
        return book.size;
      },
      clear: function() {
        book.clear();
      }
    };
  }

  // src/app/download/auth-store.js
  function createAuthStore(p) {
    const session = p && p.session || null;
    const A = p.auth;
    const G = p.gesture;
    const lim = p.limits || {};
    const schedule = p && p.setTimeout || setTimeout;
    const DEBOUNCE_MS = p && p.debounceMs || 120;
    const K = { grants: "sfAuthGrants", pending: "sfAuthPending", gestures: "sfGestures" };
    let timer = null;
    function hydrate() {
      return new Promise(function(res) {
        try {
          if (!session) return res();
          const defaults = {};
          defaults[K.grants] = {};
          defaults[K.pending] = {};
          defaults[K.gestures] = [];
          session.get(defaults, function(r) {
            try {
              A.hydrate({
                grants: r && r[K.grants] || {},
                pending: r && r[K.pending] || {}
              });
              G.hydrate(r && r[K.gestures] || [], lim.GESTURE_KEEP_MS);
            } catch (e) {
            }
            res();
          });
        } catch (e) {
          res();
        }
      });
    }
    function persist() {
      if (timer) return;
      timer = schedule(function() {
        timer = null;
        try {
          if (!session) return;
          const snap = A.snapshot();
          const out = {};
          out[K.gestures] = G.snapshot(lim.GESTURE_KEEP_MS);
          out[K.grants] = snap.grants;
          out[K.pending] = snap.pending;
          session.set(out);
        } catch (e) {
        }
      }, DEBOUNCE_MS);
    }
    function grant(tabId, origin) {
      if (A.grant(tabId, origin)) persist();
    }
    function revoke(tabId) {
      if (A.revoke(tabId)) persist();
    }
    function markPass(id) {
      A.markPass(id);
    }
    function forgetTab(tabId) {
      try {
        A.forgetTab(tabId);
      } catch (e) {
      }
      persist();
    }
    function setOpener(tabId, openerTabId) {
      try {
        A.setOpener(tabId, openerTabId);
      } catch (e) {
      }
    }
    function flush() {
      if (!timer) return;
      try {
        typeof clearTimeout === "function" && clearTimeout(timer);
      } catch (e) {
      }
      timer = null;
      persist();
    }
    return {
      KEYS: K,
      hydrate,
      persist,
      grant,
      revoke,
      markPass,
      forgetTab,
      setOpener,
      flush
    };
  }

  // src/app/download/site-first-store.js
  function createSiteFirstStore(p) {
    const local = p && p.local || null;
    const S = p.siteFirst;
    const schedule = p && p.setTimeout || setTimeout;
    const DEBOUNCE_MS = p && p.debounceMs || 300;
    const KEY3 = "sfSiteFirstSeen";
    let timer = null;
    function hydrate() {
      return new Promise(function(res) {
        try {
          if (!local) return res();
          const defaults = {};
          defaults[KEY3] = {};
          local.get(defaults, function(r) {
            try {
              S.hydrate(r && r[KEY3] || {});
            } catch (e) {
            }
            res();
          });
        } catch (e) {
          res();
        }
      });
    }
    function seen(key) {
      return S.isSeen(key);
    }
    function mark(key) {
      if (!S.mark(key)) return;
      if (timer) return;
      timer = schedule(function() {
        timer = null;
        try {
          if (!local) return;
          const out = {};
          out[KEY3] = S.prune();
          local.set(out);
        } catch (e) {
        }
      }, DEBOUNCE_MS);
    }
    return {
      KEY: KEY3,
      hydrate,
      seen,
      mark
    };
  }

  // src/app/download/hold-deadline.js
  function createHoldDeadlines(p) {
    const session = p && p.session || null;
    const alarms = p && p.alarms || null;
    const now = p && p.now || function() {
      return Date.now();
    };
    const ALARM = p && p.alarmName || "sfDlHoldExpire";
    const K = p && p.key || "sfDlHolds";
    const MAX2 = p && p.max || 24;
    const mem = /* @__PURE__ */ Object.create(null);
    function list() {
      return Object.keys(mem).map(function(k) {
        return mem[k];
      });
    }
    function count() {
      return Object.keys(mem).length;
    }
    function flush() {
      if (!session || !session.set) return;
      try {
        const out = {};
        out[K] = mem;
        session.set(out);
      } catch (e) {
      }
    }
    function syncAlarm() {
      if (!alarms) return;
      try {
        const all = list();
        if (!all.length) {
          if (alarms.clear) alarms.clear(ALARM, function() {
          });
          return;
        }
        let earliest = all[0].at;
        for (let i = 1; i < all.length; i++) if (all[i].at < earliest) earliest = all[i].at;
        if (!alarms.create) return;
        alarms.create(ALARM, { when: Math.max(now() + 1e3, earliest + 1e3) });
      } catch (e) {
      }
    }
    function arm(rec, ms) {
      if (!rec || rec.id == null) return 0;
      const at = now() + (typeof ms === "number" && ms > 0 ? ms : 3e4);
      mem[rec.id] = {
        id: rec.id,
        tabId: rec.tabId == null ? null : rec.tabId,
        host: rec.host || "",
        filename: rec.filename || "",
        url: rec.url || "",
        siteKey: rec.siteKey || "",
        at
      };
      const keys = Object.keys(mem);
      if (keys.length > MAX2) {
        keys.sort(function(a, b) {
          return mem[a].at - mem[b].at;
        });
        while (keys.length > MAX2) delete mem[keys.shift()];
      }
      flush();
      syncAlarm();
      return at;
    }
    function disarm(id) {
      if (id == null || !mem[id]) return false;
      delete mem[id];
      flush();
      syncAlarm();
      return true;
    }
    function due(t) {
      const ts = typeof t === "number" ? t : now();
      return list().filter(function(r) {
        return r.at <= ts;
      }).sort(function(a, b) {
        return a.at - b.at;
      });
    }
    function prune(ids) {
      if (!ids || !ids.length) return;
      let changed = false;
      for (let i = 0; i < ids.length; i++) {
        if (mem[ids[i]]) {
          delete mem[ids[i]];
          changed = true;
        }
      }
      if (!changed) return;
      flush();
      syncAlarm();
    }
    function clear() {
      Object.keys(mem).forEach(function(k) {
        delete mem[k];
      });
      flush();
      syncAlarm();
    }
    function hydrate() {
      return new Promise(function(res) {
        try {
          if (!session || !session.get) return res();
          const defs = {};
          defs[K] = {};
          session.get(defs, function(r) {
            try {
              const saved = r && r[K] || {};
              Object.keys(saved).forEach(function(k) {
                if (!mem[k] && saved[k] && typeof saved[k].at === "number") mem[k] = saved[k];
              });
              syncAlarm();
            } catch (e) {
            }
            res();
          });
        } catch (e) {
          res();
        }
      });
    }
    return {
      KEYS: { holds: K },
      arm,
      disarm,
      due,
      prune,
      clear,
      list,
      count,
      hydrate,
      syncAlarm
    };
  }

  // src/app/download/expire.js
  function createExpireFlow(p) {
    const downloads = p.downloads;
    const runtime = p.runtime;
    const cancelAndErase = p.cancelAndErase;
    const stat = p.stat;
    const notify = p.notify;
    const log = p.log || function() {
    };
    function expire(rec) {
      if (!rec || rec.id == null) return false;
      const id = rec.id;
      const tid = rec.tabId == null ? null : rec.tabId;
      function finish(blocked, why) {
        if (!blocked) {
          try {
            if (tid != null && tid >= 0) notify.holdExpired(tid, rec.host || "", rec.filename || "", why || "cancel-failed");
          } catch (e) {
          }
          log("[auto-dl] 超时取消未生效（" + (why || "") + "）：" + (rec.url || ""));
          return;
        }
        try {
          cancelAndErase(id);
        } catch (e) {
        }
        try {
          stat.bumpOnce();
        } catch (e) {
        }
        try {
          if (tid != null && tid >= 0) notify.holdExpired(tid, rec.host || "", rec.filename || "", "cancelled");
        } catch (e) {
        }
        log("[auto-dl] 30 秒未确认，已自动取消下载：" + (rec.url || ""));
      }
      try {
        downloads.cancel(id, function() {
          const err = runtime.lastError;
          if (!err) {
            finish(true);
            return;
          }
          try {
            downloads.search({ id }, function(items) {
              const it = items && items[0];
              if (!it) {
                finish(false, "gone");
                return;
              }
              if (it.state === "complete") {
                finish(false, "complete");
                return;
              }
              if (it.state === "interrupted") {
                finish(true);
                return;
              }
              finish(false, "cancel-failed");
            });
          } catch (e) {
            finish(false, "search-failed");
          }
        });
      } catch (e) {
        finish(false, "throw");
      }
      return true;
    }
    return { expire };
  }

  // src/app/download/save-probe.js
  var KEY = "sfDlSaveProbe";
  var MAX = 20;
  var THROTTLE_MS = 6e4;
  function createSaveProbe(p) {
    const storage = p.storage;
    const now = typeof p.now === "function" ? p.now : function() {
      return Date.now();
    };
    const log = typeof p.log === "function" ? p.log : function() {
    };
    const lastAt = /* @__PURE__ */ new Map();
    function note(rec) {
      try {
        if (!rec || !rec.url) return;
        if (rec.highRisk && !rec.nameSignal) return;
        const t = now();
        const url = String(rec.url);
        const prev = lastAt.get(url);
        if (prev && t - prev < THROTTLE_MS) return;
        lastAt.set(url, t);
        if (lastAt.size > 200) lastAt.clear();
        storage.local.get({ [KEY]: [] }, function(r) {
          try {
            const arr = r && Array.isArray(r[KEY]) ? r[KEY] : [];
            arr.unshift(Object.assign({ at: t }, rec));
            storage.local.set({ [KEY]: arr.slice(0, MAX) });
          } catch (e) {
          }
        });
      } catch (e) {
        log("[dl-probe] 记录失败：" + (e && e.message ? e.message : e));
      }
    }
    return { note, KEY };
  }

  // src/app/download/archive-range.js
  var MAX_PROBE_BYTES = 512;
  var PROBE_TIMEOUT_MS = 1200;
  function createArchiveRangeProbe(env) {
    const e = env || {};
    const fetchFn = typeof e.fetchFn === "function" ? e.fetchFn : null;
    const AbortCtl = typeof e.AbortControllerCtor === "function" ? e.AbortControllerCtor : null;
    const setT = typeof e.setTimeoutFn === "function" ? e.setTimeoutFn : null;
    const clearT = typeof e.clearTimeoutFn === "function" ? e.clearTimeoutFn : null;
    function readCapped(resp, max) {
      return Promise.resolve().then(function() {
        const body = resp && resp.body;
        if (body && typeof body.getReader === "function") {
          let pump = function() {
            if (out.length >= max) {
              try {
                if (typeof reader.cancel === "function") reader.cancel();
              } catch (err) {
              }
              return Promise.resolve(out);
            }
            return reader.read().then(function(step) {
              if (!step || step.done) return out;
              const v = step.value;
              if (v && v.length) {
                const take = Math.min(v.length, max - out.length);
                for (let i = 0; i < take; i++) out.push(v[i] & 255);
              }
              return pump();
            });
          };
          const reader = body.getReader();
          const out = [];
          return pump();
        }
        if (resp && typeof resp.arrayBuffer === "function") {
          return resp.arrayBuffer().then(function(ab) {
            const u8 = new Uint8Array(ab);
            const out = [];
            for (let i = 0; i < u8.length && i < max; i++) out.push(u8[i]);
            return out;
          });
        }
        return [];
      });
    }
    return async function probeRange(url) {
      if (!fetchFn || !/^https?:\/\//i.test(String(url || ""))) return { ok: false, reason: "bad_url" };
      let ctrl = null;
      let timer = null;
      try {
        if (AbortCtl) ctrl = new AbortCtl();
        if (setT) timer = setT(function() {
          try {
            if (ctrl) ctrl.abort();
          } catch (err) {
          }
        }, PROBE_TIMEOUT_MS);
        const resp = await fetchFn(String(url), {
          method: "GET",
          headers: { Range: "bytes=0-" + (MAX_PROBE_BYTES - 1) },
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "follow",
          signal: ctrl ? ctrl.signal : void 0
        });
        if (!resp || !resp.ok) return { ok: false, status: resp ? resp.status : 0, reason: "http_error" };
        const status = resp.status || 0;
        if (status !== 206 && status !== 200) {
          try {
            if (resp.body && typeof resp.body.cancel === "function") resp.body.cancel();
          } catch (err) {
          }
          return { ok: false, status, reason: "bad_status" };
        }
        const bytes = await readCapped(resp, MAX_PROBE_BYTES);
        if (!Array.isArray(bytes) || !bytes.length) return { ok: false, status, reason: "empty" };
        return { ok: true, status, bytes };
      } catch (err) {
        return { ok: false, reason: "fetch_failed" };
      } finally {
        if (timer && clearT) {
          try {
            clearT(timer);
          } catch (err) {
          }
        }
      }
    };
  }

  // src/app/dl-learn/index.js
  var dl_learn_exports = {};
  __export(dl_learn_exports, {
    createDlBlacklist: () => createDlBlacklist,
    createFetchFollower: () => createFetchFollower,
    createLearnLog: () => createLearnLog,
    createLearner: () => createLearner,
    createSniffer: () => createSniffer
  });

  // src/app/dl-learn/log.js
  function createLearnLog(p) {
    const storage = p.storage;
    const now = p.now || function() {
      return Date.now();
    };
    const log = p.log || function() {
    };
    const ring = [];
    function learnLog(kind, url, host, note) {
      try {
        log("[dl-learn] " + kind + " | " + (host || "-") + " | " + (note || "") + " | " + String(url || "").slice(0, 200));
      } catch (e) {
      }
      try {
        const rec = { t: now(), kind, host: host || "", note: note || "", url: String(url || "").slice(0, 300) };
        ring.push(rec);
        if (ring.length > 40) ring.shift();
        storage.local.get({ sf_dl_learn_log: [] }, function(r) {
          const arr = Array.isArray(r.sf_dl_learn_log) ? r.sf_dl_learn_log : [];
          arr.push(rec);
          while (arr.length > 40) arr.shift();
          try {
            storage.local.set({ sf_dl_learn_log: arr });
          } catch (e) {
          }
        });
      } catch (e) {
      }
    }
    return { learnLog };
  }

  // src/domain/dl-learn/b64.js
  function urlsInText(txt) {
    const out = [];
    const s = String(txt || "");
    const re = /https?:\/\/[^\s"'<>\\)\]}]+/ig;
    let m;
    while ((m = re.exec(s)) && out.length < 8) {
      const u = m[0].replace(/[.,;]+$/, "");
      if (out.indexOf(u) === -1) out.push(u);
    }
    return out;
  }
  function urlsFromB64(s, decode) {
    const out = [];
    let t = String(s || "");
    if (t.length < 16 || !/^[A-Za-z0-9_\-+/=]+$/.test(t)) return out;
    t = t.replace(/-/g, "+").replace(/_/g, "/");
    while (t.length % 4) t += "=";
    let txt = "";
    try {
      txt = decode(t);
    } catch (e) {
      return out;
    }
    if (!txt) return out;
    const naked = txt.replace(/[\u0000-\u001f]+/g, "").trim();
    if (/^https?:\/\/\S+$/i.test(naked)) {
      out.push(naked);
      return out;
    }
    try {
      const obj = JSON.parse(naked);
      (function walk(x, d) {
        if (!x || d > 4 || out.length > 8) return;
        if (typeof x === "string") {
          if (/^https?:\/\/\S+$/i.test(x)) out.push(x);
          return;
        }
        if (Array.isArray(x)) {
          for (let i = 0; i < x.length; i++) walk(x[i], d + 1);
          return;
        }
        if (typeof x === "object") {
          const ks = Object.keys(x);
          for (let i = 0; i < ks.length; i++) walk(x[ks[i]], d + 1);
        }
      })(obj, 0);
      if (out.length) return out;
    } catch (e) {
    }
    return urlsInText(naked);
  }
  function b64Urls(v, decode) {
    const out = [];
    let s = String(v || "").trim();
    if (!s) return out;
    try {
      s = decodeURIComponent(s);
    } catch (e) {
    }
    const push = function(list) {
      for (let i = 0; i < list.length && out.length < 8; i++) {
        if (out.indexOf(list[i]) === -1) out.push(list[i]);
      }
    };
    const parts = s.split(".").filter(function(x) {
      return x.length >= 16;
    });
    const cands = parts.length ? parts : [s];
    for (let i = 0; i < cands.length && out.length < 8; i++) push(urlsFromB64(cands[i], decode));
    if (!out.length) push(urlsInText(s));
    return out;
  }

  // src/domain/dl-learn/redirect.js
  function looksRedirectEndpoint(url) {
    let u = null;
    try {
      u = new URL(String(url || ""));
    } catch (e) {
      return false;
    }
    if (/\/(go|goto|jump|redirect|redir|out|link|click|event|transfer)(\/|$)/i.test(u.pathname || "")) return true;
    if (/[?&](url|u|target|to|redirect|redir|jump|link)=(https?%3a|https?:|\/)/i.test(u.search || "")) return true;
    return false;
  }
  function decodeRedirectTarget(url, fromReg, decode, regDomain) {
    let u = null;
    try {
      u = new URL(String(url || ""));
    } catch (e) {
      return "";
    }
    const cands = [];
    const add = function(x) {
      const v = String(x || "").trim();
      if (v && /^https?:\/\//i.test(v) && cands.length < 24) cands.push(v);
    };
    const scan = function(v) {
      let dv = v;
      try {
        dv = decodeURIComponent(v);
      } catch (e) {
      }
      add(dv);
      b64Urls(v, decode).forEach(add);
    };
    try {
      u.searchParams.forEach(scan);
    } catch (e) {
    }
    if (u.hash && u.hash.length > 1) {
      try {
        new URLSearchParams(u.hash.replace(/^#\/?[^?]*\??/, "")).forEach(scan);
      } catch (e) {
      }
    }
    for (let i = 0; i < cands.length; i++) {
      let h = "";
      try {
        h = new URL(cands[i]).hostname.toLowerCase();
      } catch (e) {
        continue;
      }
      const r = regDomain(h);
      if (!h || !r) continue;
      if (fromReg && r === fromReg) continue;
      return { host: h, url: cands[i] };
    }
    return "";
  }
  function redirectLearnCandidate(d, regDomain, isRedirectEndpoint) {
    if (!d || !d.redirectUrl) return null;
    const looks = isRedirectEndpoint || looksRedirectEndpoint;
    const tgt = String(d.redirectUrl);
    if (!/^https?:/i.test(tgt)) return null;
    const srcUrl = String(d.url || "");
    if (!looks(srcUrl)) return null;
    const hostOf2 = function(u) {
      try {
        return new URL(String(u || "")).hostname.toLowerCase();
      } catch (e) {
        return "";
      }
    };
    const th = hostOf2(tgt);
    const tr = th ? regDomain(th) : "";
    if (!th || !tr) return null;
    const fromHost = hostOf2(d.initiator) || hostOf2(d.documentUrl) || hostOf2(srcUrl);
    const fr = fromHost ? regDomain(fromHost) : "";
    if (fr && tr === fr) return null;
    return { url: srcUrl, from: fromHost || hostOf2(srcUrl), redirectUrl: tgt };
  }

  // src/domain/dl-learn/key.js
  var SHARED_STORAGE_DOMAINS = [
    "volces.com",
    // 火山引擎 TOS（tos-cn-beijing.volces.com）
    "volcengine.com",
    "aliyuncs.com",
    // 阿里云 OSS（oss-cn-hangzhou.aliyuncs.com）
    "myqcloud.com",
    // 腾讯云 COS（bucket.cos.ap-x.myqcloud.com）
    "qcloud.com",
    "bcebos.com",
    // 百度 BOS
    "bcevod.com",
    "upyun.com",
    "qiniu.com",
    "qiniucdn.com",
    "qbox.me",
    "jdcloud-oss.com",
    "ctyunxs.cn",
    // 天翼云
    "hicloud.com"
  ];
  function isSharedStorageHost(host) {
    const h = String(host || "").toLowerCase();
    if (!h) return false;
    for (let i = 0; i < SHARED_STORAGE_DOMAINS.length; i++) {
      const d = SHARED_STORAGE_DOMAINS[i];
      if (h === d || h.endsWith("." + d)) return true;
    }
    return false;
  }
  var SERVICE_SEGMENT_RE = /^(tos|cos|oss|s3|obs|bce|bcebos|kodo|vod|img|cdn|static|dl|file|files)(-[a-z0-9-]+)*$/i;
  function keyFor(host, regDomain) {
    const h = String(host || "").toLowerCase().replace(/\.$/, "");
    if (!h) return "";
    if (isSharedStorageHost(h)) {
      const parts = h.split(".");
      if (parts.length < 4) return "";
      if (SERVICE_SEGMENT_RE.test(parts[0])) return "";
      return h;
    }
    return regDomain(h) || h;
  }

  // src/domain/dl-learn/prune.js
  var DL_BL_TTL = 90 * 24 * 60 * 60 * 1e3;
  var DL_BL_MAX = 500;
  var DL_BL_TTL_SHARED = 14 * 24 * 60 * 60 * 1e3;
  var DL_BL_SNIFF_PROMOTE_HITS = 2;
  function isHardBlockableEntry(e) {
    if (!e) return false;
    if (String(e.via || "") !== "sniff") return true;
    return (Number(e.hits) || 1) >= DL_BL_SNIFF_PROMOTE_HITS;
  }
  function pruneBlacklist(map, now, isSharedStorageHost2) {
    if (!map) return false;
    let changed = false;
    for (const d in map) {
      const e = map[d];
      const _ttl = isSharedStorageHost2(d) ? DL_BL_TTL_SHARED : DL_BL_TTL;
      if (!e || !e.last || now - e.last > _ttl) {
        delete map[d];
        changed = true;
        continue;
      }
      if (isSharedStorageHost2(d) && String(d).split(".").length < 3) {
        delete map[d];
        changed = true;
      }
    }
    const keys = Object.keys(map);
    if (keys.length > DL_BL_MAX) {
      keys.sort(function(a, b) {
        return (map[b].last || 0) - (map[a].last || 0);
      });
      keys.slice(DL_BL_MAX).forEach(function(k) {
        delete map[k];
      });
      changed = true;
    }
    return changed;
  }

  // src/domain/dl-learn/sample.js
  var DL_BL_SAMPLE_MAX = 80;
  function baseName(s) {
    const i = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\"));
    return i === -1 ? s : s.slice(i + 1);
  }
  function stripControl(s) {
    return s.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  }
  function decodeLoose(s) {
    if (s.indexOf("%") === -1) return s;
    try {
      return decodeURIComponent(s);
    } catch (e) {
    }
    try {
      return s.replace(/(?:%[0-9A-Fa-f]{2})+/g, function(m) {
        try {
          return decodeURIComponent(m);
        } catch (e2) {
          return m;
        }
      });
    } catch (e3) {
      return s;
    }
  }
  function extOf(s) {
    const m = /\.[A-Za-z0-9]{1,8}$/.exec(s);
    return m && m.index > 0 ? m[0] : "";
  }
  function clampSample(raw, max) {
    const maxLen = typeof max === "number" && max > 0 ? Math.floor(max) : DL_BL_SAMPLE_MAX;
    let s = baseName(stripControl(String(raw == null ? "" : raw)));
    if (!s) return "";
    s = decodeLoose(s);
    s = baseName(stripControl(s));
    if (!s) return "";
    if (s.length <= maxLen) return s;
    const ext = extOf(s);
    const room = maxLen - ext.length - 1;
    if (room < 1) return s.slice(0, maxLen);
    return s.slice(0, room) + "…" + ext;
  }

  // src/domain/dl-learn/page.js
  var DL_BL_PAGE_MAX = 120;
  function normalizePageUrl(raw, max) {
    const maxLen = typeof max === "number" && max > 0 ? Math.floor(max) : DL_BL_PAGE_MAX;
    let u;
    try {
      u = new URL(String(raw == null ? "" : raw));
    } catch (e) {
      return "";
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    const host = String(u.host || "").toLowerCase();
    if (!host) return "";
    const path = u.pathname && u.pathname !== "/" ? u.pathname : "";
    let s = host + path;
    if (s.length > maxLen) s = s.slice(0, maxLen - 1) + "…";
    return s;
  }

  // src/app/dl-learn/store.js
  function createDlBlacklist(p) {
    const storage = p.storage;
    const now = p.now || function() {
      return Date.now();
    };
    const KEY3 = p.key || "dlBlacklist";
    const isShared = p.isSharedStorageHost;
    const pruneBlacklist2 = p.pruneBlacklist;
    let map = null;
    let loading = null;
    function save() {
      try {
        storage.local.set({ [KEY3]: map || {} });
      } catch (e) {
      }
    }
    function prune() {
      if (!map) return false;
      const changed = pruneBlacklist2(map, now(), isShared);
      if (changed) save();
      return changed;
    }
    function load() {
      if (map) return Promise.resolve(map);
      if (loading) return loading;
      loading = new Promise(function(resolve) {
        try {
          storage.local.get({ [KEY3]: {} }, function(r) {
            map = r && r[KEY3] || {};
            prune();
            resolve(map);
          });
        } catch (e) {
          map = {};
          resolve(map);
        }
      });
      return loading;
    }
    function upsert(key, meta, opts) {
      if (!map || !key) return false;
      const o = opts || {};
      const t = now();
      const cur = map[key];
      if (cur) {
        cur.last = t;
        cur.hits = (cur.hits || 1) + 1;
        if (o.updateFrom && meta && meta.from && cur.from !== meta.from) cur.from = meta.from;
        if (o.updateFrom && meta && meta.fromPage) {
          const fp2 = normalizePageUrl(meta.fromPage, DL_BL_PAGE_MAX);
          if (fp2 && cur.fromPage !== fp2) cur.fromPage = fp2;
        }
        if (o.updateFrom && meta && meta.sample) {
          const s = clampSample(meta.sample, DL_BL_SAMPLE_MAX);
          if (s && cur.sample !== s) cur.sample = s;
        }
        return false;
      }
      const fp = meta && meta.fromPage ? normalizePageUrl(meta.fromPage, DL_BL_PAGE_MAX) : "";
      const rec = {
        first: t,
        last: t,
        hits: 1,
        sample: meta && meta.sample ? clampSample(meta.sample, DL_BL_SAMPLE_MAX) : "",
        from: meta && meta.from ? String(meta.from).slice(0, 120) : "",
        via: meta && meta.via ? String(meta.via).slice(0, 16) : ""
      };
      if (fp) rec.fromPage = fp;
      map[key] = rec;
      return true;
    }
    function has(host, keyFor2, regDomain, accept) {
      if (!map) return false;
      const h = (host || "").toLowerCase();
      if (!h) return false;
      const ok = function(k) {
        if (!map[k]) return false;
        if (typeof accept !== "function") return true;
        return !!accept(map[k], k);
      };
      const key = keyFor2(h);
      if (key && ok(key)) return true;
      const dom = regDomain(h);
      if (dom && ok(dom)) return true;
      if (isShared(h)) {
        let rest = h;
        while (rest.indexOf(".") > 0 && rest.split(".").length >= 3) {
          rest = rest.slice(rest.indexOf(".") + 1);
          if (ok(rest)) return true;
        }
      }
      return false;
    }
    function domains() {
      return load().then(function() {
        return Object.keys(map || {});
      });
    }
    function entries() {
      return load().then(function() {
        return Object.keys(map || {}).map(function(d) {
          return Object.assign({ domain: d }, map[d]);
        }).sort(function(a, b) {
          return (b.last || 0) - (a.last || 0);
        });
      });
    }
    function remove(domain) {
      return load().then(function() {
        if (domain && map[domain]) {
          delete map[domain];
          save();
        }
        return Object.keys(map || {});
      });
    }
    function clear() {
      return load().then(function() {
        map = {};
        save();
        return [];
      });
    }
    return {
      load,
      save,
      prune,
      upsert,
      has,
      domains,
      entries,
      remove,
      clear
    };
  }

  // src/app/dl-learn/fetch-follow.js
  function createFetchFollower(p) {
    const fetchFn = p.fetch;
    const createAbort = p.createAbortController;
    const setTimeoutFn = p.setTimeout;
    const clearTimeoutFn = p.clearTimeout;
    const now = p.now || function() {
      return Date.now();
    };
    const TIMEOUT = p.timeoutMs || 6e3;
    const DEDUPE = p.dedupeMs || 6e4;
    const cache = /* @__PURE__ */ new Map();
    function resolve(url) {
      const raw = String(url || "");
      if (!/^https?:\/\//i.test(raw)) return Promise.resolve("");
      const t0 = now();
      const prev = cache.get(raw);
      if (prev && t0 - prev.t < DEDUPE) return Promise.resolve(prev.host || "");
      let ctrl = null, timer = null;
      try {
        ctrl = createAbort();
      } catch (e) {
        return Promise.resolve("");
      }
      timer = setTimeoutFn(function() {
        try {
          ctrl.abort();
        } catch (e) {
        }
      }, TIMEOUT);
      const done = function(h) {
        try {
          clearTimeoutFn(timer);
        } catch (e) {
        }
        cache.set(raw, { t: t0, host: h || "" });
        return h || "";
      };
      return fetchFn(raw, {
        method: "GET",
        redirect: "follow",
        credentials: "omit",
        cache: "no-store",
        signal: ctrl.signal
      }).then(function(res) {
        const finalUrl = String(res && res.url || "");
        try {
          if (res && res.body && res.body.cancel) res.body.cancel();
        } catch (e) {
        }
        try {
          ctrl.abort();
        } catch (e) {
        }
        let h = "";
        try {
          h = new URL(finalUrl).hostname.toLowerCase();
        } catch (e) {
        }
        return done(h);
      }).catch(function() {
        return done("");
      });
    }
    return { resolve };
  }

  // src/app/dl-learn/learn.js
  function createLearner(p) {
    const store = p.store;
    const learnLog = p.learnLog || function() {
    };
    const regDomain = p.regDomain;
    const isFollowEnabled = p.isFollowEnabled || function() {
      return true;
    };
    function add(downloadHost, meta) {
      const h = (downloadHost || "").toLowerCase();
      if (!h) return;
      return Promise.all([store.load(), p.getSettings()]).then(function(arr) {
        const settings = arr[1];
        if (p.isProtected(h, settings)) return;
        const dom = p.keyFor(h);
        if (!dom) return;
        store.upsert(dom, {
          sample: meta && meta.filename ? String(meta.filename) : "",
          from: meta && meta.from ? String(meta.from) : "",
          fromPage: meta && meta.fromPage ? String(meta.fromPage) : "",
          via: meta && meta.via ? String(meta.via) : ""
        }, { updateFrom: true });
        store.prune();
        store.save();
      }).catch(function() {
      });
    }
    function core(url, meta) {
      const m = meta || {};
      const raw = String(url || "").trim();
      const fromHost = String(m.from || "").toLowerCase().replace(/:\d+$/, "");
      const fromReg = fromHost ? regDomain(fromHost) : "";
      if (!/^https?:/i.test(raw)) {
        learnLog("skip", raw, "", "非 http");
        return Promise.resolve("");
      }
      let host = "";
      try {
        host = new URL(raw).hostname.toLowerCase();
      } catch (e) {
        return Promise.resolve("");
      }
      const dec = p.decodeTarget(raw, fromReg);
      if (dec) {
        learnLog("decode", raw, dec.host, "从跳转端点解出真实分发域");
        return Promise.resolve(add(dec.host, { filename: m.filename || "", from: fromHost, fromPage: m.fromPage || "", via: "goto-decode" })).then(function() {
          return dec.host;
        });
      }
      if (p.looksRedirect(raw)) {
        if (!isFollowEnabled()) {
          learnLog("skip", raw, host, "跳转端点，且解析器跟随已关闭");
          return Promise.resolve("");
        }
        return p.resolveByFetch(raw).then(function(fh) {
          const fhReg = fh ? regDomain(fh) : "";
          if (!fh || !fhReg) {
            learnLog("skip", raw, "", "跟随跳转未取到地址");
            return "";
          }
          if (fromReg && fhReg === fromReg) {
            learnLog("skip", raw, fh, "跟随跳转仍落在同注册域");
            return "";
          }
          learnLog("fetch", raw, fh, "跟随跳转取到真实分发域");
          return Promise.resolve(add(fh, { filename: m.filename || "", from: fromHost, fromPage: m.fromPage || "", via: "fetch-resolve" })).then(function() {
            return fh;
          });
        });
      }
      const reg = regDomain(host);
      if (fromReg && reg === fromReg) {
        learnLog("skip", raw, host, "同注册域，非载荷");
        return Promise.resolve("");
      }
      learnLog("add", raw, host, m.filename ? "文件名 " + String(m.filename).slice(0, 60) : "");
      return Promise.resolve(add(host, { filename: m.filename || "", from: fromHost, fromPage: m.fromPage || "", via: m.via || "" })).then(function() {
        return host;
      });
    }
    function learn(url, meta) {
      try {
        return core(url, meta);
      } catch (e) {
        learnLog("error", url, "", "内部异常 " + String(e && e.message || e));
        return Promise.resolve("");
      }
    }
    return { learn, add };
  }

  // src/app/dl-learn/sniff.js
  function createSniffer(p) {
    const store = p.store;
    const learnLog = p.learnLog || function() {
    };
    const regDomain = p.regDomain;
    const keyFor2 = p.keyFor;
    function learnPayloadHosts(msg) {
      return Promise.all([store.load(), p.getSettings()]).then(function(arr) {
        const settings = arr[1];
        const pageHost = String(msg && msg.pageHost || "").toLowerCase().replace(/:\d+$/, "");
        const pageReg = regDomain(pageHost);
        const learned = [];
        const items = msg && msg.items || [];
        for (let i = 0; i < items.length && i < 16; i++) {
          const it = items[i] || {};
          const url = String(it.url || "");
          if (!/^https?:/i.test(url)) continue;
          let urlEff = url;
          if (p.looksRedirect(url)) {
            const d = p.decodeTarget(url, pageReg);
            if (d) urlEff = d.url;
          }
          let host = "";
          try {
            host = new URL(urlEff).hostname.toLowerCase();
          } catch (e) {
            continue;
          }
          if (!host) continue;
          if (p.isProtected(host, settings)) {
            learnLog("skip", url, host, "嗅探：受保护域名");
            continue;
          }
          const reg = regDomain(host);
          if (!reg) continue;
          if (pageReg && reg === pageReg) {
            learnLog("skip", url, host, "嗅探：同注册域，非载荷");
            continue;
          }
          const key = keyFor2(host);
          if (!key) {
            learnLog("skip", url, host, "嗅探：记账键过宽");
            continue;
          }
          const isNew = store.upsert(key, {
            sample: p.fileOfUrl(urlEff) || "",
            from: pageHost,
            fromPage: msg && msg.pageUrl ? String(msg.pageUrl) : "",
            via: "sniff"
          }, { updateFrom: false });
          if (isNew) {
            learned.push(key);
            learnLog("add", urlEff, host, urlEff === url ? "嗅探：新增" : "嗅探：从 token 解出后新增");
          } else {
            learnLog("add", urlEff, host, "嗅探：已存在，计数 +1");
          }
        }
        if (learned.length) {
          store.prune();
          store.save();
        }
        return learned;
      }).catch(function() {
        return [];
      });
    }
    return { learnPayloadHosts };
  }

  // src/app/brand-pool/index.js
  var brand_pool_exports = {};
  __export(brand_pool_exports, {
    createBrandPoolStore: () => createBrandPoolStore
  });

  // src/data/brand-pool.js
  var BRAND_POOL_LIMITS = {
    ttlDays: 30,
    // 最近 N 天内声称过的品牌才参与聚类
    maxHosts: 300,
    // 灰名单最多保留的主机数（按最近出现淘汰）
    maxVendorsPerHost: 16,
    // 单个主机最多保留的 vendor 数
    minVendors: 2,
    // 至少 2 个**不同厂商**才判为模板站 / 流量池
    warnScore: 44
    // 旧口径参考值；实际按当前灵敏度的 warn 线抬升（见 content/main.js）
  };
  var BRAND_POOL_DENY_APEXES = [
    "github.io",
    "githubusercontent.com",
    "gitlab.io",
    "gitee.io",
    "bitbucket.io",
    "vercel.app",
    "now.sh",
    "netlify.app",
    "pages.dev",
    "workers.dev",
    "herokuapp.com",
    "appspot.com",
    "web.app",
    "firebaseapp.com",
    "glitch.me",
    "surge.sh",
    "fly.dev",
    "onrender.com",
    "railway.app",
    "replit.dev",
    "repl.co",
    "deno.dev",
    "neocities.org",
    "blogspot.com",
    "blogger.com",
    "wordpress.com",
    "tumblr.com",
    "wixsite.com",
    "wix.com",
    "weebly.com",
    "squarespace.com",
    "medium.com",
    "substack.com",
    "notion.site",
    "telegraph.ph",
    "cloudfront.net",
    "amazonaws.com",
    "azurewebsites.net",
    "azureedge.net",
    "aliyuncs.com",
    "myqcloud.com",
    "qcloud.com",
    "qiniudn.com",
    "bcebos.com",
    "upyun.com",
    "upaiyun.com",
    "cdn77.org",
    "fastly.net",
    "akamaized.net",
    "cloudflare.com",
    "googleapis.com",
    "gstatic.com",
    "googleusercontent.com",
    "bit.ly",
    "bitly.com",
    "t.co",
    "tinyurl.com",
    "goo.gl",
    "rebrand.ly",
    "cutt.ly",
    "t.cn",
    "url.cn",
    "dwz.cn",
    "suo.im",
    "mrw.so",
    "sourl.cn",
    "b23.tv",
    "ddns.net",
    "duckdns.org",
    "no-ip.org",
    "no-ip.com",
    "dynu.net",
    "hopto.org",
    "zapto.org",
    "dyndns.org",
    "freeddns.org",
    "ngrok.io",
    "ngrok-free.app",
    "trycloudflare.com",
    "loca.lt",
    "serveo.net"
  ];
  var BRAND_POOL_INSTALLER_EXT = [
    "exe",
    "msi",
    "msix",
    "apk",
    "dmg",
    "pkg",
    "zip",
    "rar",
    "7z",
    "tar",
    "gz"
  ];
  var BRAND_POOL_DOWNLOAD_TEXT_SRC = "下载|安装包|安装程序|客户端|电脑版|pc版|安装器|download|installer|setup";

  // src/domain/brand-pool/index.js
  var BRAND_POOL_KEY = "sfBrandPool";
  var INSTALLER_RE = new RegExp("\\.(?:" + BRAND_POOL_INSTALLER_EXT.join("|") + ")(?:[?#]|$)", "i");
  var DOWNLOAD_TEXT_RE = new RegExp(BRAND_POOL_DOWNLOAD_TEXT_SRC, "i");
  var IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
  var DAY_MS = 864e5;
  function isPoolScopeHost(host) {
    const h = String(host || "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
    if (!h || h.indexOf(".") === -1) return false;
    if (IPV4_RE.test(h) || h.indexOf(":") !== -1) return false;
    for (let i = 0; i < BRAND_POOL_DENY_APEXES.length; i++) {
      const apex = BRAND_POOL_DENY_APEXES[i];
      if (h === apex || h.endsWith("." + apex)) return false;
    }
    return true;
  }
  function observeClaim(map, key, claim, now, limits) {
    const L = limits || BRAND_POOL_LIMITS;
    const empty = { changed: false, pool: false, vendors: [], brands: [] };
    if (!map || typeof map !== "object" || !key || !claim || !claim.vendor || !claim.brand) return empty;
    const t = typeof now === "number" && isFinite(now) ? now : 0;
    const ttlMs = (Number(L.ttlDays) || 30) * DAY_MS;
    const maxVendors = Math.max(1, Number(L.maxVendorsPerHost) || 16);
    let changed = false;
    let rec = map[key];
    if (!rec || typeof rec !== "object") {
      rec = { first: t, last: t, vendors: {} };
      map[key] = rec;
      changed = true;
    }
    if (!rec.vendors || typeof rec.vendors !== "object") {
      rec.vendors = {};
      changed = true;
    }
    Object.keys(rec.vendors).forEach(function(v) {
      const e = rec.vendors[v];
      const last = e && typeof e.last === "number" ? e.last : 0;
      if (!e || t - last > ttlMs) {
        delete rec.vendors[v];
        changed = true;
      }
    });
    const vendor = String(claim.vendor);
    const brand = String(claim.brand);
    const cur = rec.vendors[vendor];
    if (!cur) {
      rec.vendors[vendor] = { brand, first: t, last: t, hits: 1 };
      changed = true;
      const vs = Object.keys(rec.vendors);
      if (vs.length > maxVendors) {
        vs.sort(function(a, b) {
          return (rec.vendors[a].last || 0) - (rec.vendors[b].last || 0);
        });
        while (Object.keys(rec.vendors).length > maxVendors) {
          delete rec.vendors[vs.shift()];
          changed = true;
        }
      }
    } else {
      cur.brand = brand;
      cur.last = t;
      cur.hits = (cur.hits || 1) + 1;
      changed = true;
    }
    if (!rec.first) rec.first = t;
    rec.last = t;
    const active = Object.keys(rec.vendors).sort(function(a, b) {
      return (rec.vendors[b].last || 0) - (rec.vendors[a].last || 0);
    });
    const brands = active.map(function(v) {
      return rec.vendors[v].brand;
    });
    const pool = active.length >= Math.max(2, Number(L.minVendors) || 2);
    changed = pruneBrandPool(map, t, L) || changed;
    return { changed, pool, vendors: active, brands };
  }
  function pruneBrandPool(map, now, limits) {
    if (!map || typeof map !== "object") return false;
    const L = limits || BRAND_POOL_LIMITS;
    const t = typeof now === "number" && isFinite(now) ? now : 0;
    const ttlMs = (Number(L.ttlDays) || 30) * DAY_MS;
    const maxHosts = Math.max(1, Number(L.maxHosts) || 300);
    let changed = false;
    const keys = Object.keys(map);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const rec = map[k];
      if (!rec || typeof rec !== "object") {
        delete map[k];
        changed = true;
        continue;
      }
      const last = typeof rec.last === "number" ? rec.last : 0;
      if (t - last > ttlMs) {
        delete map[k];
        changed = true;
        continue;
      }
      if (rec.vendors && typeof rec.vendors === "object") {
        const vs = Object.keys(rec.vendors);
        for (let j = 0; j < vs.length; j++) {
          const e = rec.vendors[vs[j]];
          const vl = e && typeof e.last === "number" ? e.last : 0;
          if (!e || t - vl > ttlMs) {
            delete rec.vendors[vs[j]];
            changed = true;
          }
        }
      }
    }
    const rest = Object.keys(map);
    if (rest.length > maxHosts) {
      rest.sort(function(a, b) {
        return (map[a].last || 0) - (map[b].last || 0);
      });
      while (Object.keys(map).length > maxHosts) {
        delete map[rest.shift()];
        changed = true;
      }
    }
    return changed;
  }

  // src/app/brand-pool/index.js
  var SNAPSHOT_PATH = "gray/template-sites.json";
  var CLOUD_GRAY_KEY2 = "sfCloudGray";
  function createBrandPoolStore(p) {
    const storage = p.storage;
    const now = p.now || function() {
      return 0;
    };
    const regDomain = p.regDomain;
    const KEY3 = p.key || BRAND_POOL_KEY;
    let map = null;
    let loading = null;
    let snapshot = null;
    let snapshotLoading = null;
    function save() {
      try {
        storage.local.set({ [KEY3]: map || {} });
      } catch (e) {
      }
    }
    function load() {
      if (map) return Promise.resolve(map);
      if (loading) return loading;
      loading = new Promise(function(resolve) {
        try {
          storage.local.get({ [KEY3]: {} }, function(r) {
            map = r && r[KEY3] || {};
            pruneBrandPool(map, now(), BRAND_POOL_LIMITS);
            resolve(map);
          });
        } catch (e) {
          map = {};
          resolve(map);
        }
      });
      return loading;
    }
    function parseSnapshot2(text) {
      let j = null;
      try {
        j = typeof text === "string" ? JSON.parse(text) : text;
      } catch (e) {
        return null;
      }
      if (!j || typeof j !== "object" || !Array.isArray(j.domains)) return null;
      const version = String(j.version || "").slice(0, 32);
      const set = /* @__PURE__ */ new Set();
      for (let i = 0; i < j.domains.length; i++) {
        const d = String(j.domains[i] || "").trim().toLowerCase().replace(/^\.+/, "").replace(/\.+$/, "");
        if (!d || d.indexOf("/") !== -1 || d.indexOf(" ") !== -1) continue;
        set.add(d);
      }
      return { version, set };
    }
    function loadSnapshot() {
      if (snapshot) return Promise.resolve(snapshot);
      if (snapshotLoading) return snapshotLoading;
      if (typeof p.loadSnapshotText !== "function") return Promise.resolve(null);
      let url = "";
      try {
        url = typeof p.getUrl === "function" ? String(p.getUrl(SNAPSHOT_PATH) || "") : "";
      } catch (e) {
        url = "";
      }
      if (!url) return Promise.resolve(null);
      snapshotLoading = Promise.resolve().then(function() {
        return p.loadSnapshotText(url);
      }).then(function(text) {
        return parseSnapshot2(text);
      }, function() {
        return null;
      }).then(function(snap) {
        snapshotLoading = null;
        if (snap) snapshot = snap;
        return snap;
      });
      return snapshotLoading;
    }
    function loadCloudSnapshot() {
      return new Promise(function(resolve) {
        try {
          storage.local.get({ [CLOUD_GRAY_KEY2]: null }, function(r) {
            const raw = r && r[CLOUD_GRAY_KEY2];
            resolve(raw ? parseSnapshot2(raw) : null);
          });
        } catch (e) {
          resolve(null);
        }
      });
    }
    function matchSnapshot(snap, host) {
      if (!snap || !snap.set || !snap.set.size) return { hit: false, version: snap ? snap.version : "" };
      const h = String(host || "").toLowerCase().replace(/:\d+$/, "").replace(/\.+$/, "");
      if (!h) return { hit: false, version: snap.version };
      const hNoWww = h.replace(/^www\./, "");
      const hit = snap.set.has(h) || snap.set.has(hNoWww);
      if (hit) return { hit: true, version: snap.version };
      const parts = hNoWww.split(".");
      for (let i = 1; i < parts.length - 1; i++) {
        if (snap.set.has(parts.slice(i).join("."))) return { hit: true, version: snap.version };
      }
      return { hit: false, version: snap.version };
    }
    function observe(host, claim) {
      const jobs = [load(), loadSnapshot(), loadCloudSnapshot()];
      if (typeof p.getSettings === "function") {
        try {
          jobs.push(Promise.resolve(p.getSettings()));
        } catch (e) {
          jobs.push(Promise.resolve(null));
        }
      } else {
        jobs.push(Promise.resolve(null));
      }
      return Promise.all(jobs).then(function(arr) {
        const m = arr[0];
        const snap = arr[1];
        const cloudSnap = arr[2];
        const settings = arr[3];
        const h = String(host || "").toLowerCase().replace(/:\d+$/, "");
        if (!h) return { ok: false, error: "no_host" };
        const cg = matchSnapshot(cloudSnap, h);
        const bg = matchSnapshot(snap, h);
        const gh = {
          hit: cg.hit || bg.hit,
          version: cg.hit ? cg.version : bg.hit ? bg.version : cg.version || bg.version
        };
        const grayBase = { cloudGray: gh.hit, grayVersion: gh.version || "" };
        const hasClaim = !!(claim && claim.brand && claim.vendor);
        if (!hasClaim) {
          return Object.assign({ ok: true, pool: false, vendors: [], brands: [] }, grayBase);
        }
        if (typeof p.isProtected === "function") {
          let prot = false;
          try {
            prot = !!p.isProtected(h, settings);
          } catch (e) {
            prot = false;
          }
          if (prot) return Object.assign({ ok: false, error: "protected", pool: false, vendors: [], brands: [] }, grayBase);
        }
        if (!isPoolScopeHost(h)) return Object.assign({ ok: false, error: "scope", pool: false, vendors: [], brands: [] }, grayBase);
        const key = regDomain ? String(regDomain(h) || "") : h;
        if (!key) return Object.assign({ ok: false, error: "scope", pool: false, vendors: [], brands: [] }, grayBase);
        const r = observeClaim(m, key, { brand: String(claim.brand), vendor: String(claim.vendor) }, now(), BRAND_POOL_LIMITS);
        if (r.changed) save();
        return Object.assign({ ok: true, key, pool: !!r.pool, vendors: r.vendors || [], brands: r.brands || [] }, grayBase);
      }).catch(function() {
        return { ok: false, error: "exception" };
      });
    }
    function prune() {
      if (!map) return false;
      const changed = pruneBrandPool(map, now(), BRAND_POOL_LIMITS);
      if (changed) save();
      return changed;
    }
    function entries() {
      return load().then(function(m) {
        return Object.keys(m || {}).map(function(k) {
          const rec = m[k] || {};
          return { host: k, first: rec.first, last: rec.last, vendors: Object.keys(rec.vendors || {}) };
        }).sort(function(a, b) {
          return (b.last || 0) - (a.last || 0);
        });
      }).catch(function() {
        return [];
      });
    }
    function remove(key) {
      return load().then(function(m) {
        const k = String(key || "").toLowerCase();
        if (!k || !m[k]) return false;
        delete m[k];
        save();
        return true;
      }).catch(function() {
        return false;
      });
    }
    function clear() {
      return load().then(function() {
        map = {};
        save();
        return true;
      }).catch(function() {
        return false;
      });
    }
    return {
      load,
      save,
      prune,
      observe,
      entries,
      remove,
      clear,
      loadSnapshot
    };
  }

  // src/app/background/behavior-chain/index.js
  var behavior_chain_exports = {};
  __export(behavior_chain_exports, {
    createBehaviorChain: () => createBehaviorChain
  });
  var DEFAULT_TTL_MS = 6e4;
  var DEFAULT_MAX_HOPS = 5;
  var MAX_TABS = 128;
  var MAX_HOST = 80;
  var MAX_DT = 6e4;
  function createBehaviorChain(env) {
    const e = env || {};
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    const ttl = typeof e.ttlMs === "number" && e.ttlMs > 0 ? e.ttlMs : DEFAULT_TTL_MS;
    const maxHops = typeof e.maxHops === "number" && e.maxHops > 0 ? e.maxHops : DEFAULT_MAX_HOPS;
    const map = /* @__PURE__ */ new Map();
    function prune(tabId, t) {
      const list = map.get(tabId);
      if (!list) return null;
      const kept = [];
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (it && typeof it.at === "number" && t - it.at <= ttl) kept.push(it);
      }
      if (!kept.length) {
        map.delete(tabId);
        return null;
      }
      if (kept.length !== list.length) map.set(tabId, kept);
      return kept;
    }
    function evictOldest(keepTabId) {
      if (map.size <= MAX_TABS) return;
      let oldestKey = null;
      let oldestAt = Infinity;
      map.forEach(function(arr, key) {
        if (key === keepTabId || !arr || !arr.length) return;
        const last = arr[arr.length - 1];
        if (last && last.at < oldestAt) {
          oldestAt = last.at;
          oldestKey = key;
        }
      });
      if (oldestKey !== null) map.delete(oldestKey);
    }
    function push(tabId, host) {
      if (tabId == null || tabId < 0) return;
      const h = String(host || "").toLowerCase().replace(/^www\./, "").slice(0, MAX_HOST);
      if (!h) return;
      const t = now();
      let list = prune(tabId, t) || [];
      if (list.length && list[list.length - 1].host === h) {
        list[list.length - 1].at = t;
        map.set(tabId, list);
        return;
      }
      list.push({ host: h, at: t });
      if (list.length > maxHops) list = list.slice(list.length - maxHops);
      map.set(tabId, list);
      evictOldest(tabId);
    }
    function get(tabId) {
      if (tabId == null || tabId < 0) return [];
      const list = prune(tabId, now());
      if (!list || list.length < 2) return [];
      const base = list[0].at;
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const dt = Math.round(list[i].at - base);
        out.push({ dt: Math.max(0, Math.min(MAX_DT, dt)), host: list[i].host });
      }
      return out;
    }
    function clear(tabId) {
      if (tabId == null) return;
      map.delete(tabId);
    }
    function size() {
      return map.size;
    }
    return { push, get, clear, size };
  }

  // src/platform/idb.js
  function createIdbStore(opts) {
    const o = opts || {};
    const dbName = o.dbName;
    const storeName = o.storeName;
    let dbPromise = null;
    function openDB() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(function(resolve, reject) {
        try {
          if (typeof indexedDB === "undefined") {
            reject(new Error("当前环境不支持 IndexedDB"));
            return;
          }
          const req = indexedDB.open(dbName, 1);
          req.onupgradeneeded = function() {
            const db = req.result;
            if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName);
          };
          req.onsuccess = function() {
            resolve(req.result);
          };
          req.onerror = function() {
            dbPromise = null;
            reject(req.error || new Error("打开 IndexedDB 失败"));
          };
          req.onblocked = function() {
            dbPromise = null;
            reject(new Error("IndexedDB 被占用"));
          };
        } catch (e) {
          dbPromise = null;
          reject(e);
        }
      });
      return dbPromise;
    }
    function get(key) {
      return openDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction(storeName, "readonly");
          const req = tx.objectStore(storeName).get(key);
          req.onsuccess = function() {
            resolve(req.result || null);
          };
          req.onerror = function() {
            reject(req.error || new Error("读取失败"));
          };
        });
      });
    }
    function put(key, value) {
      return openDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).put(value, key);
          tx.oncomplete = function() {
            resolve(true);
          };
          tx.onerror = function() {
            reject(tx.error || new Error("写入失败"));
          };
          tx.onabort = function() {
            reject(tx.error || new Error("写入被中止"));
          };
        });
      });
    }
    return { get, put };
  }

  // src/platform/crypto.js
  function b64ToBytes(b64) {
    const s = atob(String(b64 || "").replace(/-/g, "+").replace(/_/g, "/"));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  async function decryptCloudEnvelope(env, pass, tag) {
    if (!env || env._enc !== tag) throw new Error("不是加密快照（缺少 " + tag + " 标记）");
    const c = typeof globalThis !== "undefined" && globalThis.crypto || null;
    if (!c || !c.subtle) throw new Error("当前环境不支持 WebCrypto，无法解密快照");
    const enc = new TextEncoder();
    const baseKey = await c.subtle.importKey("raw", enc.encode(String(pass || "")), "PBKDF2", false, ["deriveKey"]);
    const key = await c.subtle.deriveKey(
      { name: "PBKDF2", salt: b64ToBytes(env.salt), iterations: env.iter || 12e4, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    let plain;
    try {
      plain = await c.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(env.iv) }, key, b64ToBytes(env.data));
    } catch (e) {
      throw new Error("快照解密失败（口令不匹配或文件被改动），已拒绝写入本地名单");
    }
    return JSON.parse(new TextDecoder().decode(plain));
  }
  async function verifyCloudSig(message, sigB64, jwk) {
    try {
      if (!sigB64 || typeof sigB64 !== "string") return false;
      const c = typeof globalThis !== "undefined" && globalThis.crypto || null;
      if (!c || !c.subtle) return false;
      const sig = b64ToBytes(sigB64);
      if (!sig || sig.length !== 64) return false;
      const key = await c.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      const data = new TextEncoder().encode(String(message || ""));
      return await c.subtle.verify({ name: "ECDSA", hash: { name: "SHA-256" } }, key, sig, data);
    } catch (e) {
      return false;
    }
  }

  // src/entries/background.js
  var import_jsQR = __toESM(require_jsQR(), 1);

  // src/domain/qr/index.js
  var MAX_TEXT = 512;
  var MAX_URL = 1024;
  var MIN_CROP_PX = 40;
  function parseQrText(text) {
    const raw = String(text == null ? "" : text).trim();
    if (!raw) return { ok: false, text: "", url: "", host: "" };
    const clipped = raw.length > MAX_TEXT ? raw.slice(0, MAX_TEXT) : raw;
    const m = /https?:\/\/[A-Za-z0-9\-._~:\/?#\[\]@!$&'()*+,;=%]+/i.exec(clipped);
    if (!m) return { ok: true, text: clipped, url: "", host: "" };
    let cand = m[0].replace(/[)\]}>.,;:!?]+$/, "");
    if (cand.length > MAX_URL) cand = cand.slice(0, MAX_URL);
    try {
      const u = new URL(cand);
      if (u.protocol !== "http:" && u.protocol !== "https:" || !u.hostname) {
        return { ok: true, text: clipped, url: "", host: "" };
      }
      return { ok: true, text: clipped, url: u.href, host: u.hostname.toLowerCase() };
    } catch (e) {
      return { ok: true, text: clipped, url: "", host: "" };
    }
  }
  function cropRect(rect, dpr, width, height) {
    if (!rect || typeof width !== "number" || typeof height !== "number") return null;
    if (!(width > 0) || !(height > 0)) return null;
    const s = typeof dpr === "number" && dpr > 0 && isFinite(dpr) ? dpr : 1;
    const bx = Number(rect.x) || 0;
    const by = Number(rect.y) || 0;
    const bw = Number(rect.width) || 0;
    const bh = Number(rect.height) || 0;
    const x0 = Math.max(0, Math.floor(bx * s));
    const y0 = Math.max(0, Math.floor(by * s));
    const x1 = Math.min(width, Math.ceil((bx + bw) * s));
    const y1 = Math.min(height, Math.ceil((by + bh) * s));
    const w = x1 - x0;
    const h = y1 - y0;
    if (w < MIN_CROP_PX || h < MIN_CROP_PX) return null;
    return { x: x0, y: y0, width: w, height: h };
  }
  function mergeQrLinks(data, qrLinks) {
    if (!data || !Array.isArray(data.links) || !Array.isArray(qrLinks) || !qrLinks.length) return 0;
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i < data.links.length; i++) {
      const l = data.links[i];
      if (l && l.href) seen.add(String(l.href));
    }
    let added = 0;
    for (let i = 0; i < qrLinks.length; i++) {
      const q = qrLinks[i];
      if (!q || !q.href) continue;
      const href = String(q.href);
      if (seen.has(href)) continue;
      seen.add(href);
      data.links.push({ href, text: q.text || "(.qr)" });
      added++;
    }
    return added;
  }

  // src/app/qr-scan/index.js
  function createQrScanner(ports) {
    const p = ports || {};
    const fetchBlob = typeof p.fetchBlob === "function" ? p.fetchBlob : function() {
      return Promise.resolve(null);
    };
    const decodeBlob = typeof p.decodeBlob === "function" ? p.decodeBlob : function() {
      return Promise.resolve(null);
    };
    const requestRect = typeof p.requestRect === "function" ? p.requestRect : function() {
      return Promise.resolve(null);
    };
    const capture = typeof p.capture === "function" ? p.capture : function() {
      return Promise.resolve(null);
    };
    async function decodeSafe(blob, cropFn) {
      try {
        const t = await decodeBlob(blob, cropFn || null);
        return typeof t === "string" && t ? t : null;
      } catch (e) {
        return null;
      }
    }
    function finish(text, via) {
      const r = parseQrText(text);
      return { ok: r.ok, text: r.text, url: r.url, host: r.host, via };
    }
    async function scan(srcUrl, tab) {
      const url = String(srcUrl || "").trim();
      if (!url) return { ok: false, text: "", url: "", host: "", via: "none" };
      try {
        const blob = await fetchBlob(url);
        if (blob) {
          const t = await decodeSafe(blob, null);
          if (t) return finish(t, "image");
        }
      } catch (e) {
      }
      if (tab && tab.id != null && tab.windowId != null) {
        let rect = null, dpr = 1;
        try {
          const r = await requestRect(tab.id, url);
          if (r && r.rect) {
            rect = r.rect;
            dpr = typeof r.dpr === "number" && r.dpr > 0 ? r.dpr : 1;
          }
        } catch (e) {
          rect = null;
        }
        let shot = null;
        try {
          shot = await capture(tab.windowId);
        } catch (e) {
          shot = null;
        }
        if (shot) {
          if (rect) {
            const cropFn = function(w, h) {
              return cropRect(rect, dpr, w, h);
            };
            const t1 = await decodeSafe(shot, cropFn);
            if (t1) return finish(t1, "crop");
          }
          const t2 = await decodeSafe(shot, null);
          if (t2) return finish(t2, "screenshot");
        }
      }
      return { ok: false, text: "", url: "", host: "", via: "none" };
    }
    return { scan };
  }

  // src/platform/qr.js
  async function decodeImageBlob(blob, cropFn, decodeFn) {
    if (!blob || typeof createImageBitmap !== "function" || typeof decodeFn !== "function") return null;
    let bmp = null;
    try {
      bmp = await createImageBitmap(blob);
      const sw = bmp.width, sh = bmp.height;
      if (!sw || !sh) return null;
      let c = { x: 0, y: 0, width: sw, height: sh };
      if (typeof cropFn === "function") {
        const r = cropFn(sw, sh);
        if (r) c = r;
      }
      if (!c || c.width < 1 || c.height < 1) return null;
      let canvas = null;
      if (typeof OffscreenCanvas !== "undefined") {
        canvas = new OffscreenCanvas(c.width, c.height);
      } else if (typeof document !== "undefined" && document.createElement) {
        canvas = document.createElement("canvas");
        canvas.width = c.width;
        canvas.height = c.height;
      }
      if (!canvas || typeof canvas.getContext !== "function") return null;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(bmp, c.x, c.y, c.width, c.height, 0, 0, c.width, c.height);
      const img = ctx.getImageData(0, 0, c.width, c.height);
      const out = decodeFn(img.data, img.width, img.height);
      return typeof out === "string" && out ? out : null;
    } catch (e) {
      return null;
    } finally {
      try {
        if (bmp && typeof bmp.close === "function") bmp.close();
      } catch (e) {
      }
    }
  }

  // src/data/cloud-pubkey.js
  var CLOUD_PUBKEY = {
    kty: "EC",
    crv: "P-256",
    x: "tRUaGZQUGaxw_GE3bzUSIGUwCENYzrywxzj6pQ4iSGw",
    y: "pNMqjPopfqD-sTJFao6POs-rwHxPuf2_F3olX0DKbMA"
  };

  // src/app/icp/index.js
  var icp_exports = {};
  __export(icp_exports, {
    createIcpCache: () => createIcpCache,
    createIcpQuery: () => createIcpQuery,
    createIcpRateLimiter: () => createIcpRateLimiter
  });

  // src/app/icp/cache.js
  function createIcpCache(p) {
    const now = p.now;
    const isFresh2 = p.isFresh;
    const evictionKey2 = p.evictionKey;
    const okTtl = p.okTtl;
    const failTtl = p.failTtl;
    const max = p.max;
    const map = /* @__PURE__ */ new Map();
    function get(domain) {
      const e = map.get(domain);
      if (!e) return void 0;
      if (isFresh2(e, now(), okTtl, failTtl)) return e.r;
      return void 0;
    }
    function set(domain, r) {
      map.set(domain, { r, ts: now() });
      const stale = evictionKey2(map.size, map.keys().next().value, max);
      if (stale !== null) map.delete(stale);
    }
    return { get, set };
  }

  // src/app/icp/rate-limit.js
  function createIcpRateLimiter(p) {
    const now = p.now;
    const admit2 = p.admit;
    const win = /* @__PURE__ */ new Map();
    function acquire(name, limit) {
      if (!limit) return true;
      const r = admit2(win.get(name) || [], now(), limit);
      win.set(name, r.stamps);
      return r.ok;
    }
    function reset() {
      win.clear();
    }
    return { acquire, reset };
  }

  // src/app/icp/query.js
  var TOTAL_BUDGET_MS = 1e4;
  var SOURCE_TIMEOUT_MS = 9e3;
  function createIcpQuery(p) {
    const providers = p.providers || [];
    const cache = p.cache;
    const limiter = p.limiter;
    const fetchImpl = p.fetch;
    const setTimeoutImpl = p.setTimeout;
    const clearTimeoutImpl = p.clearTimeout;
    const createAbort = p.createAbort;
    const TOTAL = p.totalBudgetMs || TOTAL_BUDGET_MS;
    const PER_SOURCE = p.sourceTimeoutMs || SOURCE_TIMEOUT_MS;
    function attempt(domain, pv, state) {
      return new Promise(function(resolve) {
        function kick() {
          if (state.winner) return resolve(null);
          if (!limiter.acquire(pv.name, pv.rateLimitPerMin || 0)) return resolve(null);
          const ctrl = createAbort();
          state.ctrls.push(ctrl);
          const timer = setTimeoutImpl(function() {
            try {
              ctrl.abort();
            } catch (e) {
            }
          }, PER_SOURCE);
          fetchImpl(pv.buildUrl(domain, pv), { signal: ctrl.signal, cache: "no-store" }).then(function(resp) {
            return resp.text().then(function(text) {
              return { resp, text };
            });
          }).then(function(o) {
            clearTimeoutImpl(timer);
            if (!o.text) return null;
            let data;
            try {
              data = JSON.parse(o.text);
            } catch (e) {
              return null;
            }
            if (!o.resp.ok) {
              const accepted = (pv.acceptStatus || []).indexOf(o.resp.status) !== -1 && typeof pv.noRecord === "function" && pv.noRecord(data);
              if (!accepted) return null;
              return { queried: true, hasIcp: false, icpNumber: null, unitName: null, service: pv.name };
            }
            const parsed = pv.parse(data);
            if (!parsed) return null;
            return {
              queried: true,
              hasIcp: !!parsed.hasIcp,
              icpNumber: parsed.icpNumber || null,
              unitName: parsed.unitName || null,
              service: pv.name
            };
          }).then(function(res) {
            resolve(res || null);
          }).catch(function() {
            clearTimeoutImpl(timer);
            resolve(null);
          });
        }
        if (pv.hedgeDelay) setTimeoutImpl(kick, pv.hedgeDelay);
        else kick();
      });
    }
    function query(domain) {
      if (!domain) return Promise.resolve({ queried: false, hasIcp: false });
      const cached = cache.get(domain);
      if (cached !== void 0) return Promise.resolve(cached);
      const state = { winner: null, ctrls: [] };
      const tasks = providers.map(function(pv) {
        return attempt(domain, pv, state);
      });
      return new Promise(function(resolve) {
        let left = tasks.length;
        let done = false;
        const budgetTimer = setTimeoutImpl(function() {
          if (done) return;
          done = true;
          resolve(null);
        }, TOTAL);
        tasks.forEach(function(pr) {
          pr.then(function(r) {
            if (done) return;
            if (r) {
              done = true;
              state.winner = r;
              clearTimeoutImpl(budgetTimer);
              resolve(r);
              return;
            }
            if (--left === 0) {
              done = true;
              clearTimeoutImpl(budgetTimer);
              resolve(null);
            }
          });
        });
      }).then(function(result) {
        state.ctrls.forEach(function(c) {
          try {
            c.abort();
          } catch (e) {
          }
        });
        if (result) {
          cache.set(domain, result);
          return result;
        }
        const failed = { queried: false, hasIcp: false };
        cache.set(domain, failed);
        return failed;
      });
    }
    return { query };
  }

  // src/data/icp-providers.js
  var ICP_LICENCE_PREFIXES = ["ICP备", "ICP证"];
  var UAPIS_NO_RECORD_CODE = "NOT_FOUND";
  var UAPIS_NO_RECORD_LICENCE = "查询失败";
  var APIHZ_NO_RECORD_WORDS = ["查询失败", "没有备案"];
  var APIHZ_RATE_LIMIT_WORDS = ["频次", "稍后", "会员"];
  var APIHZ_NO_RECORD_FIELD = "查询失败";

  // src/domain/icp/providers.js
  var NO_RECORD_MESSAGE_RE = /no\s+icp\s+record/i;
  function hasLicence(text) {
    for (let i = 0; i < ICP_LICENCE_PREFIXES.length; i++) {
      if (text.indexOf(ICP_LICENCE_PREFIXES[i]) !== -1) return true;
    }
    return false;
  }
  function hasAnyWord(text, words) {
    for (let i = 0; i < words.length; i++) {
      if (text.indexOf(words[i]) !== -1) return true;
    }
    return false;
  }
  function codeOf(d) {
    if (!d) return "";
    return String(d.code == null ? "" : d.code);
  }
  var ICP_PROVIDERS = [
    {
      name: "uapis",
      rateLimitPerMin: 0,
      // 「无备案」是 HTTP 404（见 uapis 的 parse 注释）：非 2xx 也要读正文，
      // 只有状态码在白名单里 + 正文明确「没有记录」才算已查询且无记录。
      acceptStatus: [404],
      buildUrl: function(d) {
        return "https://uapis.cn/api/v1/network/icp?domain=" + encodeURIComponent(d);
      },
      // 有备案：{"code":200,"serviceLicence":"京ICP备xxxxxxx号","unitName":"..."}
      // 无备案：{"code":200,"serviceLicence":"查询失败"} 或 HTTP 404 + {"code":"NOT_FOUND"}
      // 查不到时它仍可能回 code:200，必须靠「是否含 ICP备/ICP证」区分真实备案号与失败文案，
      // 否则会把无备案的外国站误判成 hasIcp:true，直接放行造成漏检。
      parse: function(d) {
        const lic = d && typeof d.serviceLicence === "string" ? d.serviceLicence.trim() : "";
        const ok = codeOf(d) === "200";
        if (ok && hasLicence(lic)) {
          return { hasIcp: true, icpNumber: lic, unitName: d.unitName && d.unitName !== UAPIS_NO_RECORD_LICENCE ? d.unitName : "" };
        }
        if (ok && lic === UAPIS_NO_RECORD_LICENCE) return { hasIcp: false };
        return null;
      },
      // 非 2xx 时「这条 404 是不是无记录」的判定。参数错误（INVALID_PARAM）、
      // 接口改版返回 HTML、网关 5xx 一律不算 ——「查不到原因」绝不能当成「权威确认无备案」。
      noRecord: function(d) {
        const code = codeOf(d).toUpperCase();
        const msg = String(d && d.message || "");
        return code === UAPIS_NO_RECORD_CODE || NO_RECORD_MESSAGE_RE.test(msg);
      }
    },
    {
      // 公开 demo 凭据，上游可能随时撤销；撤销后本源静默失败并回退首源/页面扫描，不影响判定安全性
      name: "apihz",
      rateLimitPerMin: 10,
      id: "88888888",
      key: "88888888",
      // 对冲延迟：uapis 有备案时 70~200ms 就答完，这 400ms 的推迟让「有备案的正常站」
      // 根本不会向第二个接口披露域名；只有 uapis 迟迟不答（无备案要 8~10s）时才真正发出请求。
      hedgeDelay: 400,
      buildUrl: function(d, c) {
        return "https://cn.apihz.cn/api/wangzhan/icp.php?id=" + encodeURIComponent(c.id) + "&key=" + encodeURIComponent(c.key) + "&domain=" + encodeURIComponent(d);
      },
      // 有备案：{"code":200,"icp":"蜀ICP备xxx号"} / 无备案：{"code":400,"msg":"查询失败或没有备案。"}
      // 这个公开 demo key 经常被限流（HTTP 仍是 200 + code:400 + "调用频次过快…"），
      // 旧实现把所有 code≠200 都当 hasIcp:false，等于把「我刚被限流」当成「权威确认无备案」。
      // 现在只有 msg 明确是「查询失败 / 没有备案」且不含限流词才算无记录。
      parse: function(d) {
        const lic = d && typeof d.icp === "string" ? d.icp.trim() : "";
        const msg = String(d && d.msg || "");
        const code = codeOf(d);
        if (code === "200" && hasLicence(lic)) {
          return { hasIcp: true, icpNumber: lic, unitName: d.unit && d.unit !== APIHZ_NO_RECORD_FIELD ? d.unit : "" };
        }
        if (code === "400" && hasAnyWord(msg, APIHZ_NO_RECORD_WORDS) && !hasAnyWord(msg, APIHZ_RATE_LIMIT_WORDS)) {
          return { hasIcp: false };
        }
        if (code === "200" && lic === APIHZ_NO_RECORD_FIELD && String(d && d.type || "").trim() === APIHZ_NO_RECORD_FIELD) {
          return { hasIcp: false };
        }
        return null;
      }
    }
  ];

  // src/domain/icp/cache-policy.js
  var ICP_TTL_OK = 24 * 60 * 60 * 1e3;
  var ICP_TTL_FAIL = 5 * 60 * 1e3;
  var ICP_CACHE_MAX = 500;
  function isFresh(entry, now, okTtl, failTtl) {
    if (!entry) return false;
    const ok = okTtl == null ? ICP_TTL_OK : okTtl;
    const fail = failTtl == null ? ICP_TTL_FAIL : failTtl;
    const ttl = entry.r && entry.r.queried ? ok : fail;
    return now - entry.ts < ttl;
  }
  function evictionKey(count, firstKey, max) {
    const cap = max == null ? ICP_CACHE_MAX : max;
    if (count <= cap) return null;
    return firstKey === void 0 ? null : firstKey;
  }

  // src/domain/icp/ratelimit.js
  var RATE_WINDOW_MS = 60 * 1e3;
  function admit(stamps, now, limit, windowMs) {
    const win = windowMs == null ? RATE_WINDOW_MS : windowMs;
    const src = stamps || [];
    if (!limit) return { ok: true, stamps: src };
    const recent = [];
    for (let i = 0; i < src.length; i++) {
      if (now - src[i] < win) recent.push(src[i]);
    }
    if (recent.length >= limit) return { ok: false, stamps: recent };
    recent.push(now);
    return { ok: true, stamps: recent };
  }

  // src/app/stats/index.js
  var stats_exports = {};
  __export(stats_exports, {
    createStatsStore: () => createStatsStore
  });

  // src/app/stats/store.js
  function createStatsStore(p) {
    const storage = p.storage;
    const now = p.now;
    const applyDetected2 = p.applyDetected;
    const bumpBlocksPure = p.bumpBlocks;
    const KEY3 = p.key || "stats";
    const DEFAULTS2 = p.defaults || { warnings: 0, blocks: 0, recent: [] };
    function read(cb) {
      storage.local.get({ [KEY3]: DEFAULTS2 }, function(r) {
        cb(r && r[KEY3] || DEFAULTS2);
      });
    }
    function record(data, hostnameFromMsg, sender) {
      const d = data || {};
      const host = String(d.hostname || d.host || hostnameFromMsg || "").toLowerCase();
      const tabId = sender && sender.tab && typeof sender.tab.id === "number" ? sender.tab.id : null;
      read(function(prev) {
        const next = applyDetected2(prev, {
          host,
          level: d.level || "safe",
          score: d.score,
          tabId,
          now: now()
        });
        storage.local.set({ [KEY3]: next });
      });
    }
    function bumpBlocks2() {
      read(function(prev) {
        storage.local.set({ [KEY3]: bumpBlocksPure(prev) });
      });
    }
    function ensure() {
      storage.local.get({ [KEY3]: DEFAULTS2 }, function(r) {
        if (!r[KEY3]) storage.local.set({ [KEY3]: DEFAULTS2 });
      });
    }
    return { record, bumpBlocks: bumpBlocks2, ensure };
  }

  // src/domain/stats/record.js
  var DEDUPE_MS = 15e3;
  var UPGRADE_DEDUPE_MS = 6e4;
  var LEVEL_RANK = { safe: 0, unknown: 0, official: 0, warn: 1, danger: 2 };
  var RECENT_MAX = 30;
  var SUSPICIOUS_MAX = 50;
  var BLOCKED_TAB_TTL = 24 * 60 * 60 * 1e3;
  function normalize2(prev) {
    const s = Object.assign({}, prev || {});
    s.warnings = typeof s.warnings === "number" ? s.warnings : 0;
    s.blocks = typeof s.blocks === "number" ? s.blocks : 0;
    s.recent = Array.isArray(s.recent) ? s.recent.slice() : [];
    s.suspicious = Array.isArray(s.suspicious) ? s.suspicious.slice() : [];
    s.blockedTabs = s.blockedTabs && typeof s.blockedTabs === "object" ? Object.assign({}, s.blockedTabs) : {};
    return s;
  }
  function sameTabIndex(list, tabId, now) {
    if (tabId == null) return -1;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] && list[i].tabId === tabId && now - list[i].time < DEDUPE_MS) return i;
    }
    return -1;
  }
  function upgradeIndex(list, host, tabId, newRank, now) {
    if (tabId == null || !host) return -1;
    const h = String(host).toLowerCase();
    for (let i = list.length - 1; i >= 0; i--) {
      const x = list[i];
      if (!x || x.tabId !== tabId) continue;
      if (String(x.hostname || "").toLowerCase() !== h) continue;
      if (now - x.time >= UPGRADE_DEDUPE_MS) continue;
      if ((LEVEL_RANK[x.level] || 0) < newRank) return i;
    }
    return -1;
  }
  function entryOf(host, score, level, now, tabId) {
    return {
      hostname: host,
      score: typeof score === "number" ? score : null,
      level,
      time: now,
      tabId: tabId != null ? tabId : void 0
    };
  }
  function applyDetected(prev, input) {
    const s = normalize2(prev);
    const level = input.level || "safe";
    const tabId = input.tabId == null ? null : input.tabId;
    const now = input.now;
    const host = input.host;
    const idx = sameTabIndex(s.recent, tabId, now);
    const entry = entryOf(host, input.score, level, now, tabId);
    const upIdx = idx < 0 ? upgradeIndex(s.recent, host, tabId, LEVEL_RANK[level] || 0, now) : -1;
    if (idx >= 0) s.recent[idx] = entry;
    else if (upIdx >= 0) {
      s.recent.splice(upIdx, 1);
      s.recent.unshift(entry);
    } else s.recent.unshift(entry);
    s.recent = s.recent.slice(0, RECENT_MAX);
    if (level === "danger") {
      const blockedTabs = s.blockedTabs;
      for (const k in blockedTabs) {
        if (now - (blockedTabs[k] || 0) > BLOCKED_TAB_TTL) delete blockedTabs[k];
      }
      if (tabId != null) {
        if (!blockedTabs[tabId]) {
          s.warnings += 1;
          blockedTabs[tabId] = now;
        }
      } else if (idx < 0) {
        s.warnings += 1;
      }
      if (host && s.suspicious.length) {
        s.suspicious = s.suspicious.filter(function(x) {
          return (x.hostname || "").toLowerCase() !== host;
        });
      }
    } else if (level === "warn") {
      const sIdx = sameTabIndex(s.suspicious, tabId, now);
      const sEntry = entryOf(host, input.score, "warn", now, tabId);
      if (sIdx >= 0) s.suspicious[sIdx] = sEntry;
      else s.suspicious.unshift(sEntry);
      s.suspicious = s.suspicious.slice(0, SUSPICIOUS_MAX);
    }
    return s;
  }
  function bumpBlocks(prev) {
    const s = Object.assign({}, prev || {});
    s.blocks = (s.blocks || 0) + 1;
    return s;
  }

  // src/app/tabreturn/index.js
  var tabreturn_exports = {};
  __export(tabreturn_exports, {
    createCloseReturn: () => createCloseReturn,
    createReturnTabsStore: () => createReturnTabsStore
  });

  // src/domain/tabreturn/map.js
  var MAX_RETURN_ENTRIES = 20;
  function shouldRemember(newTabId, srcTabId) {
    return typeof newTabId === "number" && typeof srcTabId === "number" && newTabId !== srcTabId;
  }
  function overflowKeys(keys, max) {
    const cap = typeof max === "number" && max >= 0 ? max : MAX_RETURN_ENTRIES;
    const excess = (keys ? keys.length : 0) - cap;
    return excess > 0 ? keys.slice(0, excess) : [];
  }
  function sourceOf(map, tabId) {
    if (!map) return null;
    const v = map[String(tabId)];
    return typeof v === "number" ? v : null;
  }

  // src/app/tabreturn/store.js
  var KEY2 = "sfReturnTabs";
  function createReturnTabsStore(p) {
    const o = p || {};
    const storage = o.storage || null;
    const runtime = o.runtime || null;
    let map = /* @__PURE__ */ Object.create(null);
    function persist() {
      try {
        if (!storage) return;
        const payload = {};
        payload[KEY2] = map;
        storage.set(payload, function() {
          if (runtime) void runtime.lastError;
        });
      } catch (e) {
      }
    }
    function remember(newTabId, srcTabId) {
      if (!shouldRemember(newTabId, srcTabId)) return;
      try {
        map[String(newTabId)] = srcTabId;
        overflowKeys(Object.keys(map)).forEach(function(k) {
          delete map[k];
        });
        persist();
      } catch (e) {
      }
    }
    function forget(tabId) {
      try {
        if (map[String(tabId)] === void 0) return;
        delete map[String(tabId)];
        persist();
      } catch (e) {
      }
    }
    function read(cb) {
      const useMemory = function() {
        try {
          cb(map);
        } catch (e) {
        }
      };
      try {
        if (storage) {
          const q = {};
          q[KEY2] = {};
          storage.get(q, function(r) {
            if (runtime) void runtime.lastError;
            const m = r && r[KEY2];
            if (m && typeof m === "object") map = m;
            useMemory();
          });
          return;
        }
      } catch (e) {
      }
      useMemory();
    }
    function snapshot() {
      return Object.assign(/* @__PURE__ */ Object.create(null), map);
    }
    return { remember, forget, read, snapshot };
  }

  // src/app/tabreturn/close-return.js
  function createCloseReturn(p) {
    const store = p.store;
    const tabs = p.tabs;
    const windows = p.windows || null;
    function run(curTabId, cb) {
      const respond = function(res) {
        try {
          cb(res);
        } catch (e) {
        }
      };
      const closeSelf = function() {
        try {
          tabs.remove(curTabId, function() {
          });
        } catch (e) {
        }
      };
      if (typeof curTabId !== "number") {
        respond({ ok: false, returned: false, reason: "no-tab" });
        return;
      }
      store.read(function(map) {
        const src = sourceOf(map, curTabId);
        if (src === null) {
          store.forget(curTabId);
          respond({ ok: true, returned: false, reason: "no-origin" });
          closeSelf();
          return;
        }
        tabs.get(src, function(err, t) {
          if (err || !t) {
            store.forget(curTabId);
            respond({ ok: true, returned: false, reason: "origin-gone" });
            closeSelf();
            return;
          }
          tabs.activate(src, function() {
            try {
              if (windows && typeof t.windowId === "number") windows.focus(t.windowId, function() {
              });
            } catch (e) {
            }
            store.forget(curTabId);
            respond({ ok: true, returned: true });
            closeSelf();
          });
        });
      });
    }
    return { run };
  }

  // src/app/tabstate/index.js
  var tabstate_exports = {};
  __export(tabstate_exports, {
    createTabStateStore: () => createTabStateStore
  });

  // src/app/tabstate/store.js
  function createTabStateStore(p) {
    const storage = p.storage;
    const normalizeState2 = p.normalizeState;
    const DEFAULTS2 = { dangerTabs: {}, releasedHosts: {} };
    let released = null;
    function load() {
      return new Promise(function(resolve) {
        try {
          storage.get(DEFAULTS2, function(s) {
            resolve(normalizeState2(s));
          });
        } catch (e) {
          resolve(normalizeState2(null));
        }
      });
    }
    function save(state) {
      const s = normalizeState2(state);
      try {
        storage.set({ dangerTabs: s.dangerTabs, releasedHosts: s.releasedHosts });
      } catch (e) {
      }
    }
    function noteReleased(host) {
      const h = String(host || "").toLowerCase();
      if (!h) return;
      if (!released) released = {};
      released[h] = true;
    }
    function releasedHost(host) {
      if (!released) return false;
      const h = String(host || "").toLowerCase();
      return !!(h && released[h]);
    }
    function refresh() {
      return load().then(function(s) {
        released = Object.assign({}, s.releasedHosts || {});
        return s;
      });
    }
    return { load, save, noteReleased, releasedHost, refresh };
  }

  // src/domain/tabstate/shape.js
  function normalizeState(raw) {
    const s = raw || {};
    return {
      dangerTabs: s.dangerTabs && typeof s.dangerTabs === "object" ? s.dangerTabs : {},
      releasedHosts: s.releasedHosts && typeof s.releasedHosts === "object" ? s.releasedHosts : {}
    };
  }
  function isTainted(state, tabId) {
    const s = state || {};
    const t = s.dangerTabs && s.dangerTabs[tabId];
    return !!(t && !t.released && t.chained);
  }

  // src/domain/tabstate/mutate.js
  var EMPTY = function() {
    return { dangerTabs: {}, releasedHosts: {} };
  };
  function clone(state) {
    const s = state || EMPTY();
    return {
      dangerTabs: Object.assign({}, s.dangerTabs || {}),
      releasedHosts: Object.assign({}, s.releasedHosts || {})
    };
  }
  function setDanger(state, input) {
    const s = clone(state);
    const prev = s.dangerTabs[input.tabId];
    s.dangerTabs[input.tabId] = {
      hostname: String(input.hostname || "").toLowerCase(),
      released: false,
      chained: !!(prev && prev.chained)
    };
    return { state: s, changed: true };
  }
  function markTainted(state, input) {
    if (input.tabId == null || input.tabId < 0) return { state, changed: false };
    const s = clone(state);
    const prev = s.dangerTabs[input.tabId];
    if (prev && prev.released) return { state, changed: false };
    const host = String(input.host || "").toLowerCase() || prev && prev.hostname || "";
    s.dangerTabs[input.tabId] = { hostname: host, released: false, chained: true };
    return { state: s, changed: true };
  }
  function release(state, input) {
    const s = clone(state);
    if (input.tabId != null && s.dangerTabs[input.tabId]) {
      s.dangerTabs[input.tabId] = Object.assign({}, s.dangerTabs[input.tabId], { released: true });
    }
    const host = String(input.host || "").toLowerCase();
    if (host) s.releasedHosts[host] = true;
    return { state: s, changed: true };
  }
  function clearChain(state, tabId) {
    const s = clone(state);
    const t = s.dangerTabs[tabId];
    if (!t || !t.chained || t.released) return { state, changed: false };
    delete s.dangerTabs[tabId];
    return { state: s, changed: true };
  }
  function dropTab(state, tabId) {
    const s = clone(state);
    if (!s.dangerTabs[tabId]) return { state, changed: false };
    delete s.dangerTabs[tabId];
    return { state: s, changed: true };
  }
  function chainTo(state, input) {
    const s = clone(state);
    const tab = s.dangerTabs[input.tabId];
    const prevWasDanger = !!(tab && !tab.released && tab.hostname && tab.hostname === input.prevHost);
    if (!(prevWasDanger && input.host && input.host !== input.prevHost)) {
      return { state, changed: false };
    }
    s.dangerTabs[input.tabId] = { hostname: input.host, released: false, chained: true };
    return { state: s, changed: true };
  }
  function dropIfHostChanged(state, input) {
    const s = clone(state);
    const t = s.dangerTabs[input.tabId];
    if (!t) return { state, changed: false };
    const tabHost = String(t.hostname || "").toLowerCase();
    if (!(tabHost && input.host && tabHost !== input.host)) return { state, changed: false };
    delete s.dangerTabs[input.tabId];
    return { state: s, changed: true };
  }

  // src/domain/tabstate/source.js
  function sourceHostOf(item, state, hostOf2) {
    const s = state || {};
    const dt = s.dangerTabs || {};
    const it = item || {};
    if (it.tabId && it.tabId >= 0 && dt[it.tabId] && !dt[it.tabId].released) {
      return { host: dt[it.tabId].hostname, tabIds: [it.tabId] };
    }
    const src = it.initiator || it.referrer || "";
    let h = "";
    try {
      h = hostOf2(src) || "";
    } catch (e) {
      h = "";
    }
    if (!h) return { host: "", tabIds: [] };
    if (s.releasedHosts && s.releasedHosts[h]) return { host: "", tabIds: [] };
    const tabIds = [];
    for (const id in dt) {
      if (dt[id] && !dt[id].released && dt[id].hostname === h) tabIds.push(Number(id));
    }
    if (tabIds.length) return { host: h, tabIds };
    return { host: "", tabIds: [] };
  }

  // src/app/rdap/index.js
  var rdap_exports = {};
  __export(rdap_exports, {
    createAgeCache: () => createAgeCache,
    createDomainAgeQuery: () => createDomainAgeQuery
  });

  // src/app/rdap/cache.js
  function createAgeCache(p) {
    const now = p.now;
    const TTL = p.ttl || 6 * 60 * 60 * 1e3;
    const MAX2 = p.max || 500;
    const map = /* @__PURE__ */ new Map();
    function get(domain) {
      const e = map.get(domain);
      if (e && now() - e.ts < TTL) return { days: e.days, reason: e.reason || "" };
      return void 0;
    }
    function set(domain, days, reason) {
      map.set(domain, { days, reason: reason || "", ts: now() });
      if (map.size > MAX2) {
        const first = map.keys().next().value;
        if (first !== void 0) map.delete(first);
      }
    }
    return { get, set };
  }

  // src/app/rdap/query.js
  var RDAP_BASE = "https://rdap.org/domain/";
  var TIMEOUT_MS3 = 4e3;
  function createDomainAgeQuery(p) {
    const cache = p.cache;
    const fetchImpl = p.fetch;
    const setTimeoutImpl = p.setTimeout;
    const clearTimeoutImpl = p.clearTimeout;
    const createAbort = p.createAbort;
    const now = p.now;
    const daysFromRdap2 = p.daysFromRdap;
    const base = p.base || RDAP_BASE;
    const TIMEOUT = p.timeoutMs || TIMEOUT_MS3;
    function lookup(domain) {
      if (!domain) return Promise.resolve({ days: null, reason: "invalid" });
      const cached = cache.get(domain);
      if (cached !== void 0) {
        if (cached && typeof cached === "object") {
          return Promise.resolve({ days: cached.days, reason: cached.reason || "" });
        }
        return Promise.resolve({ days: cached, reason: "" });
      }
      let days = null;
      let reason = "";
      let timer = null;
      let timedOut = false;
      try {
        const ctrl = createAbort();
        timer = setTimeoutImpl(function() {
          timedOut = true;
          try {
            ctrl.abort();
          } catch (e) {
          }
        }, TIMEOUT);
        return fetchImpl(base + encodeURIComponent(domain), {
          redirect: "follow",
          signal: ctrl.signal,
          cache: "no-store"
        }).then(function(resp) {
          clearTimeoutImpl(timer);
          if (!resp.ok) {
            reason = resp.status === 404 ? "no_record" : "unavailable";
            return null;
          }
          return resp.json().catch(function() {
            reason = "bad_response";
            return null;
          });
        }).then(function(json) {
          if (reason) return null;
          if (!json || typeof json !== "object") {
            reason = "bad_response";
            return null;
          }
          const d = daysFromRdap2(json, now());
          if (typeof d === "number" && isFinite(d)) {
            days = d;
            reason = "";
            return d;
          }
          reason = "no_registration";
          return null;
        }).catch(function() {
          days = null;
          reason = timedOut ? "timeout" : "network";
          return null;
        }).then(function() {
          cache.set(domain, days, reason);
          return { days, reason };
        });
      } catch (e) {
        cache.set(domain, null, "error");
        return Promise.resolve({ days: null, reason: "error" });
      }
    }
    function query(domain) {
      return lookup(domain).then(function(r) {
        return r.days;
      });
    }
    function queryDetailed(domain) {
      return lookup(domain).then(function(r) {
        return { days: r.days, reason: r.reason };
      });
    }
    return { query, queryDetailed };
  }

  // src/domain/rdap/days.js
  var MS_PER_DAY = 864e5;
  function registrationDate(events) {
    const list = events || [];
    for (let i = 0; i < list.length; i++) {
      const ev = list[i];
      if (ev && ev.eventAction === "registration" && ev.eventDate) return ev.eventDate;
    }
    return null;
  }
  function ageInDays(iso, now) {
    if (!iso) return null;
    const t = new Date(iso).getTime();
    if (isNaN(t)) return null;
    const ms = now - t;
    return ms < 0 ? 0 : Math.floor(ms / MS_PER_DAY);
  }
  function daysFromRdap(json, now) {
    const j = json || {};
    return ageInDays(registrationDate(j.events), now);
  }

  // src/app/settings/index.js
  var settings_exports = {};
  __export(settings_exports, {
    createSettingsStore: () => createSettingsStore
  });

  // src/app/settings/store.js
  function createSettingsStore(p) {
    const sync = p.sync;
    const defaults = p.defaults;
    const mergeSettings2 = p.mergeSettings;
    const applyLists2 = p.applyLists;
    const readLists = p.readLists;
    let cache = null;
    function get() {
      if (cache) return Promise.resolve(cache);
      return new Promise(function(resolve) {
        sync.get(defaults, function(s) {
          const merged = mergeSettings2(defaults, s);
          const finish = function(lists) {
            cache = lists ? applyLists2(merged, lists) : merged;
            resolve(cache);
          };
          try {
            if (readLists && readLists(finish)) return;
          } catch (e) {
          }
          finish(null);
        });
      });
    }
    function peek() {
      return cache;
    }
    function invalidate() {
      cache = null;
    }
    function ensureDefaults() {
      sync.get(defaults, function(s) {
        sync.set(Object.assign({}, defaults, s || {}));
      });
    }
    return { get, peek, invalidate, ensureDefaults };
  }

  // src/data/settings-defaults.js
  var DEFAULTS = {
    enabledGlobal: true,
    showWarning: true,
    autoBlockDownloads: true,
    notify: true,
    // ★ 2026-12-26：搜索结果页 L1 已知风险结果折叠（默认开；关闭后只显示徽章、不折叠）
    serpFoldRisky: true,
    // ★ 2026-12-29：自动上报（候选页本地聚合 + 每天最多一次批量发送）。默认关闭（opt-in）：
    //   没有 UI 开关之前不会启用；开启后也只发 sf-rp-1 的 1/2 态字段（0 态隐私字段永不上传）。
    // ★ 2026-12-31：自动上报时是否附带完整页面地址（含查询串）与完整主机名。
    //   v4.30.16 起默认开启（父开关 autoReport.enabled 仍默认关闭；父开关打开后子开关默认勾选）：
    //   开启时批次附带 reviewUrl（完整 URL + 查询串）与 siteHost（完整主机名）；
    //   关闭后只带明文注册域 siteDomain 与每批轮换盐的主机哈希 siteHostHash。
    autoReport: { enabled: false },
    autoReportFullUrl: true,
    autoReportHost: true,
    // ★ 2026-12-30：危险页「网络级硬拦截」（declarativeNetRequest 动态规则）开关。默认关闭（opt-in）；
    //   开启后只对已判危（danger）主机阻断其发起的下载型请求（导航/框架/XHR/other 等），请求不发出。
    netBlockDownloads: false,
    // ★ 2026-11-23：增强版「自动下载拦截」——没有用户手势却自己开始的下载，永久拦截（不限分析期）。
    //   默认开启；只在「高危文件类型 + 无近期手势 + 非可信/官方/白名单主机」时才拦，避免误伤。
    autoDownloadGuard: true,
    // ★ 2026-11-23：拦截/询问下载时是否附一行「IDM/迅雷 可能已接管」的静态提示（内容脚本读取）。
    dlManagerNotice: true,
    // ★ 2026-11-23：运行时取链探测（解析器跟随）。已判危页面上，后台只读 fetch 跟随（2026-12-23 起不再开后台标签页）
    //   重跑该页自己的同源跳转端点，看载荷最终落在哪个域名。这是唯一会主动开标签页的行为，
    //   因此给一个显式开关（默认开，内容脚本与后台各判一次）。
    resolverFollow: true,
    // ★ 2026-12-23：自动学习的下载黑名单——低置信「页面嗅探」条目是否直接硬拦。
    //   默认 false：sniff 条目只参与评分，不硬拦（真实被拦/解析确认/多次独立命中的条目仍硬拦）；
    //   true：恢复旧行为，所有学习条目一律硬拦。
    dlLearnHardBlock: false,
    // 敏感度：设置页已无对应控件（2026-11-11），恒为 'medium'；引擎侧依赖此值给阈值与组合升级分档
    sensitivity: "medium",
    aiPersona: "balanced",
    // AI 助手性格档：'balanced' 均衡 | 'efficient' 高效 | 'gentle' 温柔 | 'pro' 严谨 | 'humorous' 幽默
    remindMode: "normal",
    // 扩展整体报毒识别/提醒偏好：'normal' 正常（危险告警 + 适度主动提示）| 'quiet' 安静（仅危险告警，不弹软提示/主动建议）
    // ICP 备案权威核验总开关：关闭后完全不向第三方备案接口发起任何请求，
    // 备案判定退回「仅扫描页面文本」的旧行为（判定更保守，但零外部请求）。
    icpApiVerify: true,
    enabled: {
      knownIoc: true,
      vmDetection: true,
      domainImpersonation: true,
      execDownload: true,
      cloudDiskDist: true,
      obfuscatedJs: true,
      fakeOfficial: true,
      socialEngineering: true,
      domainStructure: true,
      redirectIframe: true
    },
    allowlist: [],
    customKeywords: [],
    customBadDomains: [],
    // ★ 2026-11-23：用户自定义「黑名单例外」（可推翻自定义黑名单，不能推翻云端/内置黑名单）
    exceptionDomains: [],
    // 威胁情报 API（可选）：默认关闭；启用后扩展用用户自有 Key 实时查询当前域名在第三方情报库的判定。
    // 框架化设计：providers 下可动态增加更多情报源；VT / GSB 两个需 Key 的源均以密文存储。
    threatIntel: {
      enabled: false,
      providers: {
        // 两个 Key 都只以 AES-GCM 密文落盘（crypto-helper 加解密），明文仅在后台 SW 内短暂存在。
        // 兼容：旧版明文 VT Key 由 handler 直接使用，设置页打开时自动迁移为密文。
        virustotal: { enabled: false, apiKey: "" },
        googlesafebrowsing: { enabled: false, apiKey: "" },
        // 银狐防护云端名单（FoxAPI）：合作者维护的云端官网/信任名单。
        // 与其它情报源不同，它**不渲染横幅**，只作为本地评分的一个补充判据（见 content.js）。
        // Key 同样以 AES-GCM 密文落盘，且仅在后台 SW 内解密使用。
        foxapi: { enabled: false, apiKey: "" }
      }
    },
    // 2026-12-24：合作者官网名单的本地快照（随扩展分发）——与威胁情报 API / FoxAPI 独立：
    //   默认开启；不联网、不显示横幅；只作为本地评分佐证（三闸见 domain/intel/partner-list.js）。
    //   FoxAPI 未配 Key / 关闭 / 失败时，只要本项开启就由后台回退到本地快照；两者都不依赖对方开关。
    partnerSnapshot: { enabled: true },
    // 社区维护的本地黑名单总开关（默认关闭）：关闭时三个名单既不加载、不自动更新，也不参与比对。
    // 开启后各名单再按自己的 enabled 开关决定是否参与。后续新增名单沿用同一结构即可。
    communityLists: { enabled: false },
    // OpenPhish 本地钓鱼黑名单：免费 feed.txt（无需 API Key），默认每天自动更新一次，
    // 名单保存在 chrome.storage.local；访问网站时与本地静态名单（域名集合）比对，命中即渲染横幅。
    openphish: { enabled: false, lastUpdated: 0 },
    // PhishDestroy 本地钓鱼黑名单：与 OpenPhish 并列的第二个静态名单源（约 14 万条裸域名），
    // 同样是「每日自动更新 + 手动更新 → 落盘 storage.local → 启动即载入内存常驻」。
    phishdestroy: { enabled: false, lastUpdated: 0 },
    // HaGeZi's Threat Intelligence Feeds（TIF）：AdBlock 语法，量级最大，机制同上但改用布隆位图
    hagezi: { enabled: false, lastUpdated: 0, variant: "full" },
    // 2026-11-11 新增：两份「社区 AdBlock 风险名单」，结构同 TIF（布隆位图 + IndexedDB），
    // 但从 AdBlock 语法里**只提取整站域名规则** ||host^，IP / 路径 / 正则 / 例外 / TLD 规则全部丢弃。
    // badware = uBlock Origin - Badware risks；dsam = Dandelion Sprout's Anti-Malware List
    badware: { enabled: false, lastUpdated: 0 },
    dsam: { enabled: false, lastUpdated: 0 }
  };

  // src/domain/settings/merge.js
  function mergeSettings(defaults, stored) {
    return Object.assign({}, defaults, stored || {});
  }
  function applyLists(settings, lists) {
    const src = lists || {};
    const out = Object.assign({}, settings || {});
    const keys = Object.keys(src);
    for (let i = 0; i < keys.length; i++) out[keys[i]] = src[keys[i]];
    return out;
  }

  // src/domain/settings/invalidate.js
  var LOCAL_SETTING_KEYS = ["allowlist", "customBadDomains", "exceptionDomains"];
  function shouldInvalidate(area, changes) {
    if (area === "sync") return true;
    if (area !== "local" || !changes) return false;
    for (let i = 0; i < LOCAL_SETTING_KEYS.length; i++) {
      if (changes[LOCAL_SETTING_KEYS[i]]) return true;
    }
    return false;
  }

  // src/app/handlers/index.js
  var handlers_exports = {};
  __export(handlers_exports, {
    createAutoReportHandler: () => createAutoReportHandler,
    createAutoUpdateHandler: () => createAutoUpdateHandler,
    createCommunityHandler: () => createCommunityHandler,
    createDlBlacklistHandler: () => createDlBlacklistHandler,
    createDownloadHandler: () => createDownloadHandler,
    createIntelHandler: () => createIntelHandler,
    createNotifyHandler: () => createNotifyHandler,
    createRescueHandler: () => createRescueHandler,
    createTabsHandler: () => createTabsHandler,
    createVerdictHandler: () => createVerdictHandler
  });

  // src/app/handlers/dl-blacklist.js
  function createDlBlacklistHandler(p) {
    const store = p.store;
    return function handleDlBlacklistMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "sf-dl-blacklist") {
        store.domains().then(function(domains) {
          try {
            sendResponse({ domains: domains || [] });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ domains: [] });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-dl-bl-list") {
        store.entries().then(function(items) {
          try {
            sendResponse({ items: items || [] });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ items: [] });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-dl-bl-remove") {
        store.remove(String(msg.domain || "").toLowerCase()).then(function() {
          try {
            sendResponse({ ok: true });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-dl-bl-clear") {
        store.clear().then(function() {
          try {
            sendResponse({ ok: true });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      return;
    };
  }

  // src/app/handlers/notify.js
  function createNotifyHandler(p) {
    const danger = p.danger;
    return function handleNotifyMsg(msg) {
      if (!msg) return;
      if (msg.type === "sf-notify") {
        danger({ title: msg.title, message: msg.message });
      }
    };
  }

  // src/app/handlers/rescue.js
  function createRescueHandler(p) {
    const handleFetchRescue = p.handleFetchRescue;
    return function handleRescueMsg(msg, sender, sendResponse) {
      if (!msg) return;
      if (msg.type === "SF_FETCH_RESCUE") {
        handleFetchRescue(msg).then(function(res) {
          try {
            sendResponse(res);
          } catch (e) {
          }
        }).catch(function(err) {
          try {
            sendResponse({ ok: false, error: err && err.message || "fetch_failed" });
          } catch (e2) {
          }
        });
        return true;
      }
    };
  }

  // src/app/handlers/tabs.js
  function createTabsHandler(p) {
    return function handleTabsMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "SF_OPEN_TAB") {
        try {
          const u = String(msg.url || "");
          const selfBase = p.selfBase();
          const okUrl = /^https?:[/][/]/i.test(u) || u.indexOf(selfBase) === 0;
          if (!okUrl) {
            try {
              sendResponse({ ok: false, error: "bad_url" });
            } catch (e) {
            }
            return true;
          }
          const srcTabId = sender && sender.tab && typeof sender.tab.id === "number" ? sender.tab.id : null;
          const createOpts = { url: u, active: msg.active !== false };
          if (srcTabId !== null) createOpts.openerTabId = srcTabId;
          const onCreated = function(tab, err) {
            if (!err && tab && typeof tab.id === "number" && srcTabId !== null) {
              p.rememberReturnTab(tab.id, srcTabId);
            }
            try {
              sendResponse({ ok: !err, tabId: tab && tab.id, error: err ? err.message : "" });
            } catch (e) {
            }
          };
          p.openTab(createOpts, function(tab, err) {
            if (err && createOpts.openerTabId !== void 0) {
              p.openTab({ url: u, active: msg.active !== false }, onCreated);
              return;
            }
            onCreated(tab, err);
          });
        } catch (e) {
          try {
            sendResponse({ ok: false, error: e && e.message || "open_failed" });
          } catch (e2) {
          }
        }
        return true;
      }
      if (msg.type === "SF_CLOSE_RETURN") {
        try {
          const cur = sender && sender.tab && typeof sender.tab.id === "number" ? sender.tab.id : null;
          if (cur === null) {
            try {
              sendResponse({ ok: false, returned: false, reason: "no-sender-tab" });
            } catch (e) {
            }
            return true;
          }
          p.closeAndReturn(cur, function(res) {
            try {
              sendResponse(res);
            } catch (e) {
            }
          });
        } catch (e) {
          try {
            sendResponse({ ok: false, returned: false, error: e && e.message || "close_failed" });
          } catch (e2) {
          }
        }
        return true;
      }
      if (msg.type === "SF_OPEN_OPTIONS_SECTION") {
        try {
          const sec = msg.section || "general";
          p.openTab({ url: p.optionsBase() + "#sec=" + encodeURIComponent(sec), active: true });
          try {
            sendResponse({ ok: true });
          } catch (e) {
          }
        } catch (e) {
          try {
            sendResponse({ ok: false });
          } catch (e2) {
          }
        }
        return true;
      }
      if (msg.type === "sf-leave") {
        if (sender.tab && sender.tab.id != null) {
          const tid = sender.tab.id;
          p.removeTab(tid, function(err) {
            if (err) {
              try {
                p.updateTab(tid, { url: "chrome://newtab/" });
              } catch (e) {
              }
            }
          });
        }
        return;
      }
      return;
    };
  }

  // src/app/handlers/verdict.js
  function createVerdictHandler(p) {
    return function handleVerdictMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      const tabId = sender && sender.tab ? sender.tab.id : null;
      if (msg.type === "sf-detected") {
        p.recordDetected(msg.data, msg.hostname, sender);
        if (msg.data && msg.data.level === "danger" && msg.hostname && typeof p.noteDangerHost === "function") {
          try {
            p.noteDangerHost(String(msg.hostname).toLowerCase());
          } catch (e) {
          }
        }
        if (msg.data && msg.data.level === "danger" && tabId != null) {
          p.loadState().then(function(state) {
            const r = p.setDanger(state, {
              tabId,
              hostname: String(msg.hostname || msg.data && msg.data.hostname || "").toLowerCase()
            });
            p.saveState(r.state);
          });
        }
        return;
      }
      if (msg.type === "sf-verdict") {
        if (tabId != null) {
          p.setLastVerdict(tabId, String(msg && msg.level || "safe"));
          p.resolveAnalysis(tabId, msg.level);
        }
        if (msg && msg.level === "danger" && msg.hostname && typeof p.noteDangerHost === "function") {
          try {
            p.noteDangerHost(String(msg.hostname).toLowerCase());
          } catch (e) {
          }
        }
        return;
      }
      if (msg.type === "sf-check-chain") {
        p.loadState().then(function(state) {
          return new Promise(function(res) {
            setTimeout(res, 40);
          }).then(function() {
            const resp = { chained: p.isTainted(state, tabId) };
            try {
              if (typeof p.navChain === "function") {
                const chain = p.navChain(tabId);
                if (Array.isArray(chain) && chain.length >= 2) resp.chain = chain;
              }
            } catch (e) {
            }
            sendResponse(resp);
          });
        });
        return true;
      }
      if (msg.type === "sf-clear-chain") {
        if (tabId != null) {
          p.loadState().then(function(state) {
            const r = p.clearChain(state, tabId);
            if (r.changed) p.saveState(r.state);
          });
        }
        return;
      }
      if (msg.type === "sf-release") {
        const host = (msg.hostname || "").toLowerCase();
        p.loadState().then(function(state) {
          const r = p.release(state, { tabId, host });
          p.saveState(r.state);
          if (host) p.noteReleased(host);
          if (host && typeof p.releaseHost === "function") {
            try {
              p.releaseHost(host);
            } catch (e) {
            }
          }
          if (tabId != null && r.state.dangerTabs[tabId]) {
            const hh = (r.state.dangerTabs[tabId].hostname || "").toLowerCase();
            if (hh) p.noteReleased(hh);
            if (hh && typeof p.releaseHost === "function") {
              try {
                p.releaseHost(hh);
              } catch (e) {
              }
            }
          }
        });
        return;
      }
      if (msg.type === "sf-brand-pool") {
        if (p.brandPool && typeof p.brandPool.observe === "function") {
          p.brandPool.observe(msg.hostname, { brand: String(msg.brand || ""), vendor: String(msg.vendor || "") }).then(function(r) {
            try {
              sendResponse(r || { ok: false });
            } catch (e) {
            }
          }).catch(function() {
            try {
              sendResponse({ ok: false });
            } catch (e) {
            }
          });
        } else {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        }
        return true;
      }
      return;
    };
  }

  // src/app/handlers/download.js
  function createDownloadHandler(p) {
    return function handleDownloadMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "sf-gesture") {
        p.noteGesture(
          msg && msg.strength === "strong" ? "strong" : "weak",
          {
            url: msg && msg.url || "",
            host: msg && msg.host || "",
            file: msg && msg.file || "",
            origin: msg && msg.origin || p.originOf(sender.tab && sender.tab.url),
            dl: !!(msg && msg.dl)
          },
          sender.tab && sender.tab.id != null ? sender.tab.id : -1
        );
        try {
          sendResponse({ ok: true });
        } catch (e) {
        }
        return;
      }
      if (msg.type === "sf-exe-deny") {
        const tid = sender.tab ? sender.tab.id : null;
        if (tid != null) {
          try {
            const pd = p.getPending(tid);
            try {
              if (pd && pd.id != null && p.hold) p.hold.disarm(pd.id);
            } catch (e0) {
            }
            if (pd && pd.id != null) p.cancelAndErase(pd.id);
          } catch (e) {
          }
          try {
            p.clearPending(tid);
          } catch (e) {
          }
          p.authPersist();
        }
        try {
          sendResponse({ ok: true });
        } catch (e) {
        }
        return;
      }
      if (msg.type === "sf-exe-timeout") {
        const tid = sender.tab ? sender.tab.id : null;
        let r = { ok: false, reason: "no_pending" };
        if (tid != null) {
          try {
            const pd = p.getPending(tid);
            if (pd && pd.id != null) {
              try {
                if (p.hold) p.hold.disarm(pd.id);
              } catch (e0) {
              }
              try {
                p.clearPending(tid);
              } catch (e1) {
              }
              r = p.expireHeld(pd, tid) || { ok: true };
            }
          } catch (e) {
            r = { ok: false, reason: "error" };
          }
        }
        try {
          sendResponse(r);
        } catch (e) {
        }
        return;
      }
      if (msg.type === "sf-allow-download") {
        const url = msg && msg.url ? String(msg.url).trim() : "";
        let pendingId = null;
        try {
          const p0 = sender.tab && sender.tab.id != null ? p.getPending(sender.tab.id) : null;
          if (p0 && p0.id != null) pendingId = p0.id;
        } catch (e) {
        }
        if (pendingId == null && msg && msg.dlId != null) {
          pendingId = typeof msg.dlId === "number" ? msg.dlId : null;
        }
        try {
          if (pendingId != null && p.hold) p.hold.disarm(pendingId);
        } catch (e0) {
        }
        if (msg && msg.grantPage && sender.tab && sender.tab.id != null) {
          p.authGrant(sender.tab.id, (msg.origin || "").toLowerCase() || p.originOf(sender.tab.url));
          try {
            const pd = p.getPending(sender.tab.id);
            const sk = pd ? pd.siteKey || "" : p.siteKeyOfHost(p.parseHost(sender.tab.url));
            if (sk) p.siteMark(sk);
          } catch (e) {
          }
          try {
            p.clearPending(sender.tab.id);
          } catch (e) {
          }
          p.authPersist();
        }
        const finishAllow = function(resumed) {
          if (url) {
            p.addAllowed(url, sender.tab ? sender.tab.id : null);
            if (!resumed && (!msg.fromPage || msg.forceBgDownload) && p.canDownload()) {
              p.downloadUrl(url, function(err) {
                if (err) {
                  try {
                    if (sender.tab && sender.tab.id != null) p.tabMsg(sender.tab.id, { type: "sf-download-allow-failed", url });
                  } catch (e2) {
                  }
                }
              });
            }
          }
          if (msg && msg.fromPage) {
            const tid = sender.tab ? sender.tab.id : null;
            if (tid != null) p.allowTabTemp(tid, msg && msg.tempMs ? msg.tempMs : 6e3);
          }
          if (!url) {
            const tid = sender.tab ? sender.tab.id : null;
            if (tid != null) p.allowTabTemp(tid, msg && msg.tempMs ? msg.tempMs : 8e3);
          }
          try {
            sendResponse({ ok: true, url, resumed: !!resumed });
          } catch (e) {
          }
        };
        p.resumeDownload(pendingId, function(ok) {
          if (ok) {
            finishAllow(true);
            return;
          }
          if (!url) {
            finishAllow(false);
            return;
          }
          try {
            p.searchByUrl(url, function(items) {
              const live = (items || []).some(function(x) {
                return x && x.state === "in_progress";
              });
              finishAllow(live);
            });
          } catch (e) {
            finishAllow(false);
          }
        });
        return true;
      }
      if (msg.type === "sf-record-blocked-download") {
        try {
          const info = { filename: "", from: msg.host || "" };
          if (msg.pageUrl) info.fromPage = msg.pageUrl;
          p.dlLearn((msg.url || "").trim(), info);
        } catch (e) {
        }
        try {
          p.bumpBlocks();
        } catch (e) {
        }
        return;
      }
      if (msg.type === "sf-learn-payload") {
        const tabId = sender.tab ? sender.tab.id : null;
        p.learnPayloadHosts(msg).then(function(learned) {
          try {
            if (learned && learned.length && tabId != null) {
              p.tabMsg(tabId, { type: "sf-payload-learned", hosts: learned });
            }
          } catch (e) {
          }
          try {
            sendResponse({ ok: true, learned: learned || [] });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-archive-probe") {
        const url = msg && typeof msg.url === "string" ? msg.url : "";
        Promise.resolve().then(function() {
          return typeof p.probeArchiveRange === "function" ? p.probeArchiveRange(url) : { ok: false, reason: "unavailable" };
        }).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ ok: false, reason: "probe_failed" });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-probe-resolver") {
        let r = { ok: false, reason: "error" };
        try {
          r = p.followResolver(msg.url || "", sender.tab ? sender.tab.id : null);
        } catch (e) {
        }
        try {
          sendResponse(r);
        } catch (e) {
        }
        return;
      }
      return;
    };
  }

  // src/app/handlers/intel.js
  function createIntelHandler(p) {
    return function handleIntelMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "sf-icp-verify") {
        if (!msg.hostname) {
          try {
            sendResponse({ queried: false, hasIcp: false });
          } catch (e) {
          }
          return true;
        }
        const dom = p.regDomain(p.stripWww((msg.hostname || "").toLowerCase()));
        p.getSettings().then(function(settings) {
          if (settings.icpApiVerify === false) return { queried: false, hasIcp: false };
          return p.queryIcp(dom);
        }).then(function(r) {
          try {
            sendResponse(r || { queried: false, hasIcp: false });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ queried: false, hasIcp: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-domain-age") {
        const dom = p.regDomain(p.stripWww((msg.hostname || "").toLowerCase()));
        let ageP;
        try {
          ageP = Promise.resolve(p.queryDomainAge(dom));
        } catch (e) {
          ageP = Promise.reject(e);
        }
        ageP.then(function(r) {
          let days = null;
          let reason = "";
          if (typeof r === "number") {
            days = r;
          } else if (r && typeof r === "object") {
            if (typeof r.days === "number") days = r.days;
            if (typeof r.reason === "string") reason = r.reason;
          }
          try {
            sendResponse({ days, reason });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ days: null, reason: "error" });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-intel-query") {
        (async function() {
          try {
            const host = (msg.hostname || "").toLowerCase();
            const cached = p.resultCache.get(host);
            if (cached) {
              try {
                sendResponse({ enabled: true, results: cached.r, errors: cached.e || [] });
              } catch (e) {
              }
              return;
            }
            const settings = await p.getSettings();
            const ti = settings.threatIntel || { enabled: false, providers: {} };
            if (!ti.enabled || !host) {
              try {
                sendResponse({ enabled: !!ti.enabled, results: [] });
              } catch (e) {
              }
              return;
            }
            const providersCfg = ti.providers || {};
            const results = [];
            const errors = [];
            for (const prov of p.providers) {
              const cfg = providersCfg[prov.id];
              if (!cfg || !cfg.enabled) continue;
              let key = cfg.apiKey || "";
              if (prov.encryptsKey && key) {
                if (p.looksEncrypted && p.looksEncrypted(key)) {
                  try {
                    key = await p.decryptKey(key);
                  } catch (e) {
                    key = "";
                  }
                }
                if (!key) {
                  errors.push({ id: prov.id, name: prov.name, status: null, reason: "decrypt", detail: "API Key 密文无法解密（可能曾手动改动或被篡改），请到「规则与名单」重新填写。" });
                  continue;
                }
              }
              try {
                const r = await prov.query(host, key, msg.url || "");
                if (r && r.malicious) {
                  results.push({ id: prov.id, name: prov.name, hasScore: !!prov.hasScore, soft: !!r.soft, score: r.score, scoreMax: r.scoreMax, detail: r.detail, src: r.src, vtLevel: r.vtLevel || "", verdictText: r.verdictText || "", engines: Array.isArray(r.engines) ? r.engines : [], stale: !!r.stale, facts: Array.isArray(r.facts) ? r.facts : [], order: prov.order || 0 });
                } else if (r && r.error) {
                  errors.push({ id: prov.id, name: prov.name, status: r.status || null, reason: r.reason || "unknown", detail: r.detail || "" });
                }
              } catch (e) {
              }
            }
            results.sort(function(a, b) {
              return (a.order || 0) - (b.order || 0);
            });
            p.resultCache.put(host, results, errors);
            try {
              sendResponse({ enabled: true, results, errors });
            } catch (e) {
            }
          } catch (e) {
            try {
              sendResponse({ enabled: false, results: [] });
            } catch (e2) {
            }
          }
        })();
        return true;
      }
      if (msg.type === "sf-foxapi-lookup") {
        (async function() {
          try {
            const r = await p.foxApiLookup(msg.hostname || "");
            try {
              sendResponse(r);
            } catch (e) {
            }
          } catch (e) {
            try {
              sendResponse({ ok: false, reason: "error" });
            } catch (_) {
            }
          }
        })();
        return true;
      }
      if (msg.type === "sf-partner-update") {
        if (typeof p.invalidateSettings === "function") p.invalidateSettings();
        if (typeof p.firePartnerUpdate !== "function") {
          try {
            sendResponse({ started: false, error: "unavailable" });
          } catch (e) {
          }
          return true;
        }
        p.firePartnerUpdate();
        try {
          sendResponse({ started: true });
        } catch (e) {
        }
        return true;
      }
      return;
    };
  }

  // src/app/handlers/community.js
  function createCommunityHandler(p) {
    return function handleCommunityMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      function startUpdate(sourceId) {
        p.invalidateSettings();
        p.fireManual(sourceId);
        try {
          sendResponse({ started: true });
        } catch (e) {
        }
        return true;
      }
      function checkNamed(sourceId) {
        (async function() {
          try {
            if (!await p.listsOn()) {
              try {
                sendResponse({ listed: false, count: 0, updated: 0, disabled: true });
              } catch (_) {
              }
              return;
            }
            const src = p.getSource(sourceId);
            await src.load();
            const listed = src.hit((msg.hostname || "").toLowerCase());
            const st = await src.stat();
            try {
              sendResponse({ listed, count: st.count, updated: st.updated });
            } catch (e) {
            }
          } catch (e) {
            try {
              sendResponse({ listed: false, count: 0, updated: 0 });
            } catch (_) {
            }
          }
        })();
        return true;
      }
      if (msg.type === "sf-openphish-update") {
        startUpdate("openphish");
        return true;
      }
      if (msg.type === "sf-openphish-check") {
        checkNamed("openphish");
        return true;
      }
      if (msg.type === "sf-phishdestroy-update") {
        startUpdate("phishdestroy");
        return true;
      }
      if (msg.type === "sf-phishdestroy-check") {
        checkNamed("phishdestroy");
        return true;
      }
      if (msg.type === "sf-hagezi-update") {
        startUpdate("hagezi");
        return true;
      }
      if (msg.type === "sf-hagezi-check") {
        checkNamed("hagezi");
        return true;
      }
      if (msg.type === "sf-adlist-update") {
        const id = String(msg.id || "");
        const adlSrc = p.getSource(id);
        if (!adlSrc || adlSrc.kind !== "adblock") {
          try {
            sendResponse({ started: false, error: "未知名单" });
          } catch (e) {
          }
          return true;
        }
        return startUpdate(id);
      }
      if (msg.type === "sf-adlist-check") {
        const id = String(msg.id || "");
        const src = p.getSource(id);
        if (!src || src.kind !== "adblock") {
          (async function() {
            try {
              sendResponse({ listed: false, count: 0, updated: 0, disabled: true });
            } catch (_) {
            }
          })();
          return true;
        }
        (async function() {
          try {
            if (!await p.listsOn()) {
              try {
                sendResponse({ listed: false, count: 0, updated: 0, disabled: true });
              } catch (_) {
              }
              return;
            }
            await src.load();
            const listed = src.hit((msg.hostname || "").toLowerCase());
            const st = await src.stat();
            try {
              sendResponse({ listed, count: st.count, updated: st.updated });
            } catch (e) {
            }
          } catch (e) {
            try {
              sendResponse({ listed: false, count: 0, updated: 0 });
            } catch (_) {
            }
          }
        })();
        return true;
      }
      return;
    };
  }

  // src/app/handlers/auto-update.js
  function createAutoUpdateHandler(p) {
    return function handleAutoUpdateMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "SF_AUTO_CHECK_NOW") {
        p.checkUpdate(true).then(function(r) {
          try {
            sendResponse(r);
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "SF_AUTO_CHECK_IF_DUE") {
        p.checkUpdate(false).then(function(r) {
          try {
            sendResponse(r || { ok: true });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "SF_AUTO_CLOUD_NOW") {
        p.cloudSync(true).then(function(r) {
          try {
            sendResponse(r);
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "SF_UPDATE_NOTIFY") {
        const tag = p.normTag(msg.latest || "");
        if (tag) {
          p.record(tag, msg.current || "");
          try {
            sendResponse({ ok: true });
          } catch (e) {
          }
        } else {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        }
        return true;
      }
      return;
    };
  }

  // src/app/handlers/auto-report.js
  function createAutoReportHandler(p) {
    return function handleAutoReportMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "sf-auto-record") {
        Promise.resolve(p.record(msg.record)).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }, function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-auto-stats") {
        Promise.resolve(p.stats()).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }, function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-auto-run") {
        Promise.resolve(p.run()).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }, function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-auto-clear") {
        Promise.resolve(p.clear()).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }, function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      return;
    };
  }

  // src/app/auto-report/index.js
  var auto_report_exports = {};
  __export(auto_report_exports, {
    AUTO_REPORT_STORE_KEY: () => AUTO_REPORT_STORE_KEY,
    createAutoReportService: () => createAutoReportService
  });

  // src/domain/auto-report/index.js
  var STORE_SCHEMA = "sf-ar-store-1";
  var BATCH_SCHEMA = "sf-auto-batch-1";
  var POLICY_VERSION = "sf-rp-1";
  var LIMITS = {
    MAX_HOSTS: 300,
    MAX_DIGESTS_PER_HOST: 5,
    RECORD_TTL_MS: 14 * 24 * 3600 * 1e3,
    RECEIPT_TTL_MS: 7 * 24 * 3600 * 1e3,
    MAX_LANDINGS: 5,
    MAX_BRANDS: 8,
    MAX_VENDORS: 8,
    MAX_TARGET_HOSTS: 8,
    MAX_BATCH_ITEMS: 30,
    MAX_ITEMS_PER_DOMAIN: 8,
    // 2026-12-31：单注册域每批最多 8 条（去重限频，防单域刷高置信度）
    MAX_BATCH_BYTES: 256 * 1024,
    FLUSH_ITEMS: 80,
    FLUSH_MIN_GAP_MS: 3600 * 1e3,
    DAILY_MS: 24 * 3600 * 1e3,
    JITTER_MS: 3 * 3600 * 1e3,
    RETRY_BACKOFF_MS: [3600 * 1e3, 6 * 3600 * 1e3, 24 * 3600 * 1e3]
  };
  var LEVEL_RANK2 = { safe: 0, warn: 1, danger: 2 };
  var LEVELS = { safe: 1, warn: 1, danger: 1 };
  function levelRank(level) {
    const r = LEVEL_RANK2[String(level || "")];
    return typeof r === "number" ? r : 0;
  }
  function _isFiniteNum(n) {
    return typeof n === "number" && isFinite(n);
  }
  function _cleanLevel(v) {
    const s = String(v || "");
    return LEVELS[s] ? s : "safe";
  }
  function _cleanScore(v) {
    const n = Number(v);
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(9999, Math.floor(n));
  }
  function _uniqStrings(arr, max, maxLen) {
    const out = [];
    const src = Array.isArray(arr) ? arr : [];
    for (let i = 0; i < src.length && out.length < max; i++) {
      const s = String(src[i] == null ? "" : src[i]).trim();
      if (!s) continue;
      const v = s.slice(0, maxLen);
      if (out.indexOf(v) === -1) out.push(v);
    }
    return out;
  }
  function _cleanHost(raw) {
    let h = String(raw == null ? "" : raw).trim().toLowerCase().replace(/\.+$/, "");
    if (h.indexOf("://") !== -1) {
      try {
        h = new URL(h).hostname.toLowerCase();
      } catch (e) {
        return "";
      }
    }
    h = h.split("/")[0].split("?")[0].split("#")[0].split(":")[0];
    h = h.replace(/^www\./, "");
    if (!h || h.length > 120) return "";
    const labels = h.split(".");
    if (labels.length < 2) return "";
    for (let i = 0; i < labels.length; i++) {
      if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(labels[i])) return "";
    }
    return h;
  }
  function _cleanDomain(raw) {
    let h = String(raw == null ? "" : raw).trim().toLowerCase().replace(/\.+$/, "");
    if (h.indexOf("://") !== -1) {
      try {
        h = new URL(h).hostname.toLowerCase();
      } catch (e) {
        return "";
      }
    }
    h = h.split("/")[0].split("?")[0].split("#")[0].split(":")[0].replace(/^www\./, "");
    if (!h || h.length > 120) return "";
    if (h.split(".").length < 2 || !/^[a-z0-9.-]+$/.test(h) || h.indexOf("..") !== -1) return "";
    return h;
  }
  function _cleanReviewUrl(raw) {
    const s = String(raw == null ? "" : raw).trim();
    if (!s || s.length > 1024) return "";
    if (!/^https?:\/\//i.test(s)) return "";
    try {
      const u = new URL(s);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    } catch (e) {
      return "";
    }
    return s;
  }
  function _cleanLanding(raw) {
    let s = String(raw == null ? "" : raw).trim();
    if (!s) return "/";
    if (/^https?:\/\//i.test(s)) {
      try {
        s = new URL(s).pathname || "/";
      } catch (e) {
        s = "/";
      }
    }
    s = s.split("#")[0].split("?")[0];
    if (s.charAt(0) !== "/") s = "/" + s;
    if (!/^\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*$/.test(s)) {
      s = s.replace(/[^A-Za-z0-9._~\-/]/g, "-");
    }
    return s.slice(0, 120) || "/";
  }
  function _saltedHostHash(salt, host) {
    const s = String(salt == null ? "" : salt) + "|" + String(host == null ? "" : host);
    let a = 2166136261 >>> 0;
    let b = 2654435769 >>> 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a ^= c;
      a = Math.imul(a, 16777619) >>> 0;
      b ^= c + i * 31 & 65535;
      b = Math.imul(b, 2246822507) >>> 0;
    }
    function hex8(n) {
      let x = (n >>> 0).toString(16);
      while (x.length < 8) x = "0" + x;
      return x;
    }
    return hex8(a) + hex8(b);
  }
  function _cleanHostPlain(raw) {
    const s = String(raw == null ? "" : raw).trim().toLowerCase().replace(/\.+$/, "");
    if (!s || s.length > 120 || !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(s) || s.indexOf("..") !== -1) return "";
    return s;
  }
  function _clone(v) {
    if (Array.isArray(v)) {
      const a = [];
      for (let i = 0; i < v.length; i++) a.push(_clone(v[i]));
      return a;
    }
    if (v && typeof v === "object") {
      const o = {};
      const ks = Object.keys(v);
      for (let i = 0; i < ks.length; i++) o[ks[i]] = _clone(v[ks[i]]);
      return o;
    }
    return v;
  }
  function emptyStore() {
    return { schema: STORE_SCHEMA, hosts: {}, receipts: {}, lastAttempt: 0, lastOk: 0, nextRunAt: 0, attempts: 0 };
  }
  function normalizeStore(raw) {
    if (!raw || typeof raw !== "object" || raw.schema !== STORE_SCHEMA) return emptyStore();
    const hosts = raw.hosts && typeof raw.hosts === "object" && !Array.isArray(raw.hosts) ? raw.hosts : {};
    const receipts = raw.receipts && typeof raw.receipts === "object" && !Array.isArray(raw.receipts) ? raw.receipts : {};
    return {
      schema: STORE_SCHEMA,
      hosts,
      receipts,
      lastAttempt: _isFiniteNum(raw.lastAttempt) ? raw.lastAttempt : 0,
      lastOk: _isFiniteNum(raw.lastOk) ? raw.lastOk : 0,
      nextRunAt: _isFiniteNum(raw.nextRunAt) ? raw.nextRunAt : 0,
      attempts: _isFiniteNum(raw.attempts) ? Math.max(0, Math.min(3, Math.floor(raw.attempts))) : 0
    };
  }
  function sanitizeObservation(raw) {
    if (!raw || typeof raw !== "object") return null;
    const host = _cleanHost(raw.host);
    if (!host) return null;
    const report = raw.report;
    if (!report || typeof report !== "object" || Array.isArray(report)) return null;
    if (String(report.schema || "") !== "sf-auto-1") return null;
    const fp = report.fingerprint && typeof report.fingerprint === "object" ? report.fingerprint : null;
    const digest = fp ? String(fp.digest || "") : "";
    if (!/^[0-9a-f]{16}$/.test(digest)) return null;
    let rep;
    try {
      rep = JSON.parse(JSON.stringify(report));
    } catch (e) {
      return null;
    }
    return {
      host,
      domain: _cleanDomain(raw.domain),
      reviewUrl: _cleanReviewUrl(raw.reviewUrl),
      landing: _cleanLanding(raw.landing),
      brands: _uniqStrings(raw.brands, LIMITS.MAX_BRANDS, 64),
      vendors: _uniqStrings(raw.vendors, LIMITS.MAX_VENDORS, 64),
      targetHosts: _uniqStrings(raw.targetHosts, LIMITS.MAX_TARGET_HOSTS, 120).map(function(h) {
        return h.toLowerCase();
      }),
      report: rep,
      digest,
      level: _cleanLevel(report.level),
      score: _cleanScore(report.score),
      reportType: String(report.reportType || "template").slice(0, 32)
    };
  }
  function _trimHostDigests(rec) {
    const dg = rec.digests || {};
    const keys = Object.keys(dg);
    if (keys.length <= LIMITS.MAX_DIGESTS_PER_HOST) return;
    keys.sort(function(a, b) {
      const da = dg[a] || {}, db = dg[b] || {};
      return levelRank(db.level) - levelRank(da.level) || (db.score || 0) - (da.score || 0) || (db.lastSeen || 0) - (da.lastSeen || 0) || (a < b ? -1 : a > b ? 1 : 0);
    });
    for (let i = LIMITS.MAX_DIGESTS_PER_HOST; i < keys.length; i++) delete dg[keys[i]];
  }
  function _trimHosts(store) {
    const hosts = store.hosts || {};
    const keys = Object.keys(hosts);
    if (keys.length <= LIMITS.MAX_HOSTS) return;
    keys.sort(function(a, b) {
      const ra = hosts[a] || {}, rb = hosts[b] || {};
      return levelRank(rb.bestLevel) - levelRank(ra.bestLevel) || (rb.bestScore || 0) - (ra.bestScore || 0) || (rb.lastSeen || 0) - (ra.lastSeen || 0) || (a < b ? -1 : a > b ? 1 : 0);
    });
    for (let i = LIMITS.MAX_HOSTS; i < keys.length; i++) delete hosts[keys[i]];
  }
  function pruneStore(store, now) {
    const s = store || emptyStore();
    const t = _isFiniteNum(now) ? now : 0;
    const hosts = s.hosts || {};
    Object.keys(hosts).forEach(function(h) {
      const rec = hosts[h];
      if (!rec || typeof rec !== "object" || !_isFiniteNum(rec.lastSeen) || t - rec.lastSeen > LIMITS.RECORD_TTL_MS) {
        delete hosts[h];
        return;
      }
      const dg = rec.digests || {};
      Object.keys(dg).forEach(function(d) {
        const x = dg[d];
        if (!x || typeof x !== "object" || !_isFiniteNum(x.lastSeen) || t - x.lastSeen > LIMITS.RECORD_TTL_MS) delete dg[d];
      });
      rec.digests = dg;
    });
    const recs = s.receipts || {};
    Object.keys(recs).forEach(function(k) {
      const r = recs[k];
      if (!r || typeof r !== "object" || !_isFiniteNum(r.at) || t - r.at > LIMITS.RECEIPT_TTL_MS) delete recs[k];
    });
    Object.keys(hosts).forEach(function(h) {
      _trimHostDigests(hosts[h]);
    });
    _trimHosts(s);
    return s;
  }
  function mergeObservation(store, raw, now) {
    const s = store || emptyStore();
    if (!_isFiniteNum(now)) return { ok: false, error: "bad-time" };
    const obs = sanitizeObservation(raw);
    if (!obs) return { ok: false, error: "invalid-observation" };
    if (!s.hosts || typeof s.hosts !== "object") s.hosts = {};
    if (!s.receipts || typeof s.receipts !== "object") s.receipts = {};
    let hrec = s.hosts[obs.host];
    if (!hrec || typeof hrec !== "object") {
      hrec = {
        host: obs.host,
        domain: obs.domain || "",
        firstSeen: now,
        lastSeen: now,
        hits: 0,
        bestLevel: "safe",
        bestScore: 0,
        landings: [],
        brands: [],
        vendors: [],
        targetHosts: [],
        digests: {}
      };
      s.hosts[obs.host] = hrec;
    }
    if (obs.domain) hrec.domain = obs.domain;
    hrec.firstSeen = _isFiniteNum(hrec.firstSeen) ? Math.min(hrec.firstSeen, now) : now;
    hrec.lastSeen = now;
    hrec.hits = (_isFiniteNum(hrec.hits) ? hrec.hits : 0) + 1;
    if (levelRank(obs.level) > levelRank(hrec.bestLevel)) hrec.bestLevel = obs.level;
    if (obs.score > hrec.bestScore) hrec.bestScore = obs.score;
    hrec.landings = _uniqStrings((Array.isArray(hrec.landings) ? hrec.landings : []).concat([obs.landing]), LIMITS.MAX_LANDINGS, 120);
    hrec.brands = _uniqStrings((Array.isArray(hrec.brands) ? hrec.brands : []).concat(obs.brands), LIMITS.MAX_BRANDS, 64);
    hrec.vendors = _uniqStrings((Array.isArray(hrec.vendors) ? hrec.vendors : []).concat(obs.vendors), LIMITS.MAX_VENDORS, 64);
    hrec.targetHosts = _uniqStrings((Array.isArray(hrec.targetHosts) ? hrec.targetHosts : []).concat(obs.targetHosts), LIMITS.MAX_TARGET_HOSTS, 120);
    if (!hrec.digests || typeof hrec.digests !== "object") hrec.digests = {};
    const prev = hrec.digests[obs.digest];
    const added = !prev;
    if (prev && typeof prev === "object") {
      prev.lastSeen = now;
      prev.hits = (_isFiniteNum(prev.hits) ? prev.hits : 0) + 1;
      if (levelRank(obs.level) > levelRank(prev.level)) prev.level = obs.level;
      if (obs.score > (prev.score || 0)) prev.score = obs.score;
      prev.report = _clone(obs.report);
      prev.reportType = obs.reportType;
      if (obs.reviewUrl) prev.reviewUrl = obs.reviewUrl;
    } else {
      hrec.digests[obs.digest] = {
        digest: obs.digest,
        report: _clone(obs.report),
        reviewUrl: obs.reviewUrl || "",
        firstSeen: now,
        lastSeen: now,
        hits: 1,
        level: obs.level,
        score: obs.score,
        reportType: obs.reportType,
        sentAt: 0
      };
    }
    pruneStore(s, now);
    return { ok: true, host: obs.host, digest: obs.digest, added };
  }
  function _receiptPending(rec, receipt, now) {
    if (!receipt || typeof receipt !== "object") return true;
    if (!_isFiniteNum(receipt.at) || now - receipt.at >= LIMITS.RECEIPT_TTL_MS) return true;
    if (levelRank(rec.level) > levelRank(receipt.level)) return true;
    if (String(rec.reportType || "") !== String(receipt.reportType || "")) return true;
    return false;
  }
  function pendingEntries(store, now) {
    const s = store || emptyStore();
    const t = _isFiniteNum(now) ? now : 0;
    const out = [];
    const hosts = s.hosts || {};
    Object.keys(hosts).forEach(function(h) {
      const rec = hosts[h];
      if (!rec || !rec.digests) return;
      Object.keys(rec.digests).forEach(function(d) {
        const dg = rec.digests[d];
        if (!dg || !dg.report) return;
        if (!_receiptPending(dg, (s.receipts || {})[d], t)) return;
        out.push({ host: h, digest: d, rec: dg });
      });
    });
    out.sort(function(a, b) {
      return levelRank(b.rec.level) - levelRank(a.rec.level) || (b.rec.score || 0) - (a.rec.score || 0) || (b.rec.lastSeen || 0) - (a.rec.lastSeen || 0) || (a.digest < b.digest ? -1 : a.digest > b.digest ? 1 : 0) || (a.host < b.host ? -1 : a.host > b.host ? 1 : 0);
    });
    return out;
  }
  function selectBatch(store, now, opts) {
    const o = opts || {};
    const maxItems = NumericCap(o.maxItems, LIMITS.MAX_BATCH_ITEMS);
    const maxBytes = NumericCap(o.maxBytes, LIMITS.MAX_BATCH_BYTES);
    const entries = pendingEntries(store, now);
    const groups = /* @__PURE__ */ Object.create(null);
    const order = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (!groups[e.digest]) {
        groups[e.digest] = [];
        order.push(e.digest);
      }
      groups[e.digest].push(e);
    }
    const items = [];
    const perDomain = /* @__PURE__ */ Object.create(null);
    const maxPerDomain = Math.max(1, Math.floor(Number(o.maxPerDomain) || LIMITS.MAX_ITEMS_PER_DOMAIN));
    let bytes = 0;
    let skipped = 0;
    for (let i = 0; i < order.length; i++) {
      if (items.length >= maxItems) {
        skipped++;
        continue;
      }
      const g = groups[order[i]];
      const top = g[0];
      const item = _clone(top.rec.report);
      item.dupCount = g.length;
      const hrec = store && store.hosts && store.hosts[top.host] || {};
      const siteDomain = hrec.domain || top.host;
      if (siteDomain) {
        const _dn = String(siteDomain).slice(0, 120);
        if ((perDomain[_dn] || 0) >= maxPerDomain) {
          skipped++;
          continue;
        }
        item.siteDomain = _dn;
      }
      item.siteHostHash = _saltedHostHash(o.hostSalt || "", top.host);
      if (o.includeHost === true) {
        const sh = _cleanHostPlain(top.host);
        if (sh) item.siteHost = sh;
      }
      if (o.includeUrl === true && top.rec.reviewUrl) item.reviewUrl = String(top.rec.reviewUrl).slice(0, 1024);
      let sz = 0;
      try {
        sz = JSON.stringify(item).length;
      } catch (e) {
        sz = maxBytes + 1;
      }
      if (items.length > 0 && bytes + sz > maxBytes) {
        skipped++;
        continue;
      }
      if (sz > maxBytes) {
        skipped++;
        continue;
      }
      items.push(item);
      if (item.siteDomain) perDomain[item.siteDomain] = (perDomain[item.siteDomain] || 0) + 1;
      bytes += sz;
    }
    return { items, grouped: order.length, skipped };
  }
  function NumericCap(v, dflt) {
    const n = Number(v);
    if (!isFinite(n) || n <= 0) return dflt;
    return Math.floor(n);
  }
  function buildBatchEnvelope(items, meta) {
    const m = meta || {};
    return {
      schema: BATCH_SCHEMA,
      policyVersion: POLICY_VERSION,
      extVersion: String(m.extVersion || "").slice(0, 40),
      day: String(m.day || ""),
      batchNonce: String(m.batchNonce || "").slice(0, 64),
      itemCount: Array.isArray(items) ? items.length : 0,
      items: Array.isArray(items) ? items : []
    };
  }
  function shouldRun(store, now, enabled, opts) {
    if (!enabled) return false;
    const t = _isFiniteNum(now) ? now : 0;
    const s = store || emptyStore();
    const pending = pendingEntries(s, t).length;
    if (!pending) return false;
    const lastAttempt = _isFiniteNum(s.lastAttempt) ? s.lastAttempt : 0;
    const gapOk = lastAttempt > 0 && t - lastAttempt >= LIMITS.FLUSH_MIN_GAP_MS;
    if (pending >= LIMITS.FLUSH_ITEMS && (lastAttempt === 0 || gapOk)) return true;
    const next = _isFiniteNum(s.nextRunAt) ? s.nextRunAt : 0;
    return t >= next;
  }
  function nextDailyRunAt(now, rand) {
    const r = _isFiniteNum(rand) ? Math.max(0, Math.min(0.999999, rand)) : 0;
    return now + LIMITS.DAILY_MS + Math.floor(r * LIMITS.JITTER_MS);
  }
  function markAttempt(store, now, result) {
    const s = store || emptyStore();
    const r = result || {};
    const t = _isFiniteNum(now) ? now : 0;
    if (!s.receipts || typeof s.receipts !== "object") s.receipts = {};
    s.lastAttempt = t;
    if (r.ok) {
      const items = Array.isArray(r.items) ? r.items : [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i] || {};
        const fp = item.fingerprint && typeof item.fingerprint === "object" ? item.fingerprint : {};
        const digest = String(fp.digest || "");
        if (!/^[0-9a-f]{16}$/.test(digest)) continue;
        const level = _cleanLevel(item.level);
        s.receipts[digest] = { at: t, level, reportType: String(item.reportType || "template").slice(0, 32) };
        const hosts = s.hosts || {};
        Object.keys(hosts).forEach(function(h) {
          const rec = hosts[h];
          const dg = rec && rec.digests ? rec.digests[digest] : null;
          if (dg) dg.sentAt = t;
        });
      }
      s.lastOk = t;
      s.attempts = 0;
      s.nextRunAt = nextDailyRunAt(t, r.rand);
      return { ok: true, nextRunAt: s.nextRunAt, sent: items.length };
    }
    s.attempts = Math.min(LIMITS.RETRY_BACKOFF_MS.length, (_isFiniteNum(s.attempts) ? s.attempts : 0) + 1);
    const backoff = LIMITS.RETRY_BACKOFF_MS[Math.min(s.attempts, LIMITS.RETRY_BACKOFF_MS.length) - 1];
    s.nextRunAt = t + backoff;
    return { ok: false, attempts: s.attempts, nextRunAt: s.nextRunAt };
  }
  function hostSummaries(store, now, limit) {
    const s = store || emptyStore();
    const t = _isFiniteNum(now) ? now : 0;
    const hosts = s.hosts || {};
    const pendingByHost = /* @__PURE__ */ Object.create(null);
    const entries = pendingEntries(s, t);
    for (let i = 0; i < entries.length; i++) {
      const h = entries[i].host;
      pendingByHost[h] = (pendingByHost[h] || 0) + 1;
    }
    const max = _isFiniteNum(limit) && limit > 0 ? Math.min(Math.floor(limit), LIMITS.MAX_HOSTS) : LIMITS.MAX_HOSTS;
    const out = Object.keys(hosts).map(function(h) {
      const rec = hosts[h] || {};
      const dg = rec.digests || {};
      let sentAt = 0;
      Object.keys(dg).forEach(function(d) {
        const x = dg[d] || {};
        if (_isFiniteNum(x.sentAt) && x.sentAt > sentAt) sentAt = x.sentAt;
      });
      return {
        host: h,
        level: _cleanLevel(rec.bestLevel),
        score: _isFiniteNum(rec.bestScore) ? rec.bestScore : 0,
        hits: _isFiniteNum(rec.hits) ? rec.hits : 0,
        digests: Object.keys(dg).length,
        pending: pendingByHost[h] || 0,
        lastSeen: _isFiniteNum(rec.lastSeen) ? rec.lastSeen : 0,
        lastSent: sentAt
      };
    });
    out.sort(function(a, b) {
      return (b.pending > 0 ? 1 : 0) - (a.pending > 0 ? 1 : 0) || b.pending - a.pending || levelRank(b.level) - levelRank(a.level) || b.score - a.score || b.lastSeen - a.lastSeen || (a.host < b.host ? -1 : a.host > b.host ? 1 : 0);
    });
    return out.slice(0, max);
  }
  function storeStats(store, now) {
    const s = store || emptyStore();
    const t = _isFiniteNum(now) ? now : 0;
    const entries = pendingEntries(s, t);
    const hosts = s.hosts || {};
    const hostKeys = Object.keys(hosts);
    let digests = 0, pendingHosts = 0;
    const seenHost = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < entries.length; i++) seenHost[entries[i].host] = 1;
    for (let i = 0; i < hostKeys.length; i++) {
      const h = hosts[hostKeys[i]];
      if (h && h.digests) digests += Object.keys(h.digests).length;
    }
    pendingHosts = Object.keys(seenHost).length;
    return {
      schema: STORE_SCHEMA,
      hosts: hostKeys.length,
      digests,
      pendingHosts,
      pendingItems: entries.length,
      lastAttempt: _isFiniteNum(s.lastAttempt) ? s.lastAttempt : 0,
      lastOk: _isFiniteNum(s.lastOk) ? s.lastOk : 0,
      nextRunAt: _isFiniteNum(s.nextRunAt) ? s.nextRunAt : 0,
      attempts: _isFiniteNum(s.attempts) ? s.attempts : 0
    };
  }

  // src/app/auto-report/index.js
  var AUTO_REPORT_STORE_KEY = "sfAutoReportStore";
  function _hex(buf) {
    const a = new Uint8Array(buf);
    let out = "";
    for (let i = 0; i < a.length; i++) out += (a[i] < 16 ? "0" : "") + a[i].toString(16);
    return out;
  }
  function _dayOf(now) {
    try {
      return new Date(now).toISOString().slice(0, 10);
    } catch (e) {
      return "";
    }
  }
  function _nonce(random) {
    let out = "";
    for (let i = 0; i < 4; i++) {
      let n = Math.floor((random ? random() : Math.random()) * 4294967295) >>> 0;
      out += ("00000000" + n.toString(16)).slice(-8);
    }
    return out.slice(0, 24);
  }
  function createAutoReportService(ports) {
    const p = ports || {};
    const storage = p.storageLocal || null;
    const key = String(p.storeKey || AUTO_REPORT_STORE_KEY);
    let chain = Promise.resolve();
    function nowMs() {
      try {
        return typeof p.now === "function" ? Number(p.now()) : Date.now();
      } catch (e) {
        return Date.now();
      }
    }
    function logMsg(m) {
      try {
        if (typeof p.log === "function") p.log(m);
      } catch (e) {
      }
    }
    function loadStore() {
      return new Promise(function(resolve) {
        if (!storage || typeof storage.get !== "function") {
          resolve(emptyStore());
          return;
        }
        try {
          storage.get(key, function(res) {
            const raw = res && typeof res === "object" ? res[key] : null;
            resolve(normalizeStore(raw));
          });
        } catch (e) {
          resolve(emptyStore());
        }
      });
    }
    function saveStore(store) {
      return new Promise(function(resolve) {
        if (!storage || typeof storage.set !== "function") {
          resolve(false);
          return;
        }
        try {
          const obj = {};
          obj[key] = store;
          storage.set(obj, function() {
            resolve(true);
          });
        } catch (e) {
          resolve(false);
        }
      });
    }
    function enqueue(fn) {
      const run2 = chain.then(fn, fn);
      chain = run2.then(function() {
      }, function() {
      });
      return run2;
    }
    async function settingsNow() {
      try {
        const s = await p.getSettings();
        return s && typeof s === "object" ? s : {};
      } catch (e) {
        return {};
      }
    }
    async function enabledNow() {
      const s = await settingsNow();
      return !!(s.autoReport && s.autoReport.enabled === true);
    }
    function record(rawRecord) {
      return enqueue(async function() {
        const st = await settingsNow();
        if (!(st.autoReport && st.autoReport.enabled === true)) return { ok: false, disabled: true };
        let rec = rawRecord;
        if (rec && typeof rec === "object" && rec.reviewUrl && st.autoReportFullUrl !== true) {
          rec = Object.assign({}, rec);
          delete rec.reviewUrl;
        }
        const store = await loadStore();
        const t = nowMs();
        const r = mergeObservation(store, rec, t);
        if (!r.ok) return { ok: false, error: r.error || "merge-failed" };
        await saveStore(store);
        return { ok: true, added: !!r.added };
      });
    }
    async function signHex(bodyText, ts) {
      const c = p.cryptoObj || null;
      if (!c || !c.subtle || typeof c.subtle.importKey !== "function") throw new Error("crypto-unavailable");
      const secret = String(p.secret || "");
      if (!secret) throw new Error("secret-missing");
      const enc = new TextEncoder();
      const k = await c.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const msg = "/auto-report\n" + ts + "\n" + bodyText;
      const mac = await c.subtle.sign("HMAC", k, enc.encode(msg));
      return _hex(mac);
    }
    async function runLocked(trigger, force) {
      const st = await settingsNow();
      if (!(st.autoReport && st.autoReport.enabled === true)) return { ok: false, skipped: "disabled", nextRunAt: 0 };
      const t = nowMs();
      const store = await loadStore();
      pruneStore(store, t);
      const dueAt = Number(store.nextRunAt) || 0;
      if (!force && !shouldRun(store, t, true)) {
        await saveStore(store);
        return { ok: false, skipped: "not-due", nextRunAt: dueAt };
      }
      const batch = selectBatch(store, t, {
        includeUrl: st.autoReportFullUrl === true,
        includeHost: st.autoReportHost === true,
        hostSalt: _nonce(p.random)
      });
      if (!batch.items.length) {
        await saveStore(store);
        return { ok: false, skipped: "empty", nextRunAt: dueAt };
      }
      const envelope = buildBatchEnvelope(batch.items, {
        extVersion: String(p.version || ""),
        day: _dayOf(t),
        batchNonce: _nonce(p.random)
      });
      const bodyText = JSON.stringify(envelope);
      const endpoint = String(p.endpoint || "");
      if (!endpoint || !p.fetchFn) {
        markAttempt(store, t, { ok: false });
        await saveStore(store);
        return { ok: false, error: "not-configured", attempted: true };
      }
      let status = 0;
      try {
        const ts = String(t);
        const sig = await signHex(bodyText, ts);
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = ctrl ? setTimeout(function() {
          try {
            ctrl.abort();
          } catch (e) {
          }
        }, 2e4) : null;
        let resp;
        try {
          resp = await p.fetchFn(endpoint + "/auto-report", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-SF-Ts": ts, "X-SF-Sig": sig },
            body: bodyText,
            signal: ctrl ? ctrl.signal : void 0
          });
        } finally {
          if (timer) clearTimeout(timer);
        }
        status = resp && typeof resp.status === "number" ? resp.status : 0;
        let text = "";
        try {
          text = await resp.text();
        } catch (e) {
          text = "";
        }
        let data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch (e) {
          data = null;
        }
        const ok = !!(resp && resp.ok && data && data.ok !== false);
        if (ok) {
          const m = markAttempt(store, t, { ok: true, items: batch.items, rand: typeof p.random === "function" ? p.random() : 0 });
          await saveStore(store);
          logMsg("[auto-report] sent " + batch.items.length + " items (status " + status + ")");
          return { ok: true, sent: batch.items.length, nextRunAt: m.nextRunAt, status };
        }
        const m2 = markAttempt(store, t, { ok: false });
        await saveStore(store);
        logMsg("[auto-report] send failed status=" + status + " attempts=" + m2.attempts);
        return { ok: false, status, attempts: m2.attempts, nextRunAt: m2.nextRunAt, error: data && data.error || "http-error" };
      } catch (e) {
        const m3 = markAttempt(store, t, { ok: false });
        await saveStore(store);
        logMsg("[auto-report] send threw: " + (e && e.message || e));
        return { ok: false, error: "exception", attempts: m3.attempts, nextRunAt: m3.nextRunAt, status };
      }
    }
    function run(trigger, opts) {
      const force = !!(opts && opts.force === true);
      return enqueue(function() {
        return runLocked(trigger, force);
      });
    }
    function maybeRun(trigger) {
      return run(trigger);
    }
    function stats() {
      return enqueue(async function() {
        const store = await loadStore();
        const t = nowMs();
        const out = storeStats(store, t);
        out.enabled = await enabledNow();
        out.hostsList = hostSummaries(store, t, 100);
        return out;
      });
    }
    function clear() {
      return enqueue(async function() {
        await saveStore(emptyStore());
        return { ok: true };
      });
    }
    return {
      record,
      run,
      maybeRun,
      stats,
      clear,
      limits: LIMITS,
      storeSchema: STORE_SCHEMA,
      batchSchema: BATCH_SCHEMA,
      policyVersion: POLICY_VERSION
    };
  }

  // src/app/net-block/index.js
  var net_block_exports = {};
  __export(net_block_exports, {
    NET_BLOCK_STORE_KEY: () => NET_BLOCK_STORE_KEY,
    createNetBlockService: () => createNetBlockService
  });

  // src/domain/net-block/index.js
  var RULE_ID_BASE = 93e4;
  var MAX_RULE_HOSTS = 64;
  var HOST_TTL_MS = 24 * 60 * 60 * 1e3;
  var BLOCK_RESOURCE_TYPES = [
    "sub_frame",
    "object",
    "xmlhttprequest",
    "ping",
    "media",
    "websocket",
    "other"
  ];
  function normalizeHost(host) {
    let h = String(host == null ? "" : host).trim().toLowerCase();
    if (h.charAt(h.length - 1) === ".") h = h.slice(0, -1);
    if (!h || h.length > 253) return "";
    if (h.indexOf("..") !== -1) return "";
    if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(h)) return "";
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return "";
    if (h.indexOf(".") === -1) return "";
    return h;
  }
  function pruneHosts(map, now) {
    const t = Number(now) || 0;
    const rows = [];
    const keys = map && typeof map === "object" ? Object.keys(map) : [];
    for (let i = 0; i < keys.length; i++) {
      const h = normalizeHost(keys[i]);
      const exp = Number(map[keys[i]]);
      if (!h || !isFinite(exp) || exp <= t) continue;
      rows.push({ host: h, exp });
    }
    rows.sort(function(a, b) {
      return b.exp - a.exp || (a.host < b.host ? -1 : a.host > b.host ? 1 : 0);
    });
    const kept = rows.slice(0, MAX_RULE_HOSTS);
    kept.sort(function(a, b) {
      return a.host < b.host ? -1 : a.host > b.host ? 1 : 0;
    });
    const out = {};
    for (let i = 0; i < kept.length; i++) out[kept[i].host] = kept[i].exp;
    return out;
  }
  function addHost(map, host, now, ttl) {
    const h = normalizeHost(host);
    const before = map && typeof map === "object" ? map : {};
    if (!h) return { map: before, changed: false };
    const t = Number(now) || 0;
    const life = Number(ttl) > 0 ? Number(ttl) : HOST_TTL_MS;
    const next = Object.assign({}, before);
    next[h] = t + life;
    const pruned = pruneHosts(next, t);
    const changed = JSON.stringify(pruned) !== JSON.stringify(pruneHosts(before, t));
    return { map: pruned, changed };
  }
  function removeHost(map, host) {
    const h = normalizeHost(host);
    const before = map && typeof map === "object" ? map : {};
    if (!h || !Object.prototype.hasOwnProperty.call(before, h)) return { map: before, changed: false };
    const next = Object.assign({}, before);
    delete next[h];
    return { map: next, changed: true };
  }
  function isOwnRuleId(id) {
    const n = Number(id);
    return isFinite(n) && n >= RULE_ID_BASE && n < RULE_ID_BASE + MAX_RULE_HOSTS * 2;
  }
  function buildRules(map) {
    const hosts = Object.keys(map && typeof map === "object" ? map : {}).map(normalizeHost).filter(function(h) {
      return !!h;
    }).sort();
    const uniq = [];
    for (let i = 0; i < hosts.length && uniq.length < MAX_RULE_HOSTS; i++) {
      if (uniq[uniq.length - 1] !== hosts[i]) uniq.push(hosts[i]);
    }
    const out = [];
    for (let i = 0; i < uniq.length; i++) {
      const h = uniq[i];
      out.push({
        id: RULE_ID_BASE + i,
        priority: 1,
        action: { type: "block" },
        condition: {
          initiatorDomains: [h],
          resourceTypes: BLOCK_RESOURCE_TYPES.slice()
        }
      });
    }
    return out;
  }
  function diffRules(existing, desired) {
    const ours = (existing || []).filter(function(r) {
      return r && isOwnRuleId(r.id);
    });
    const want = desired || [];
    const wantById = {};
    for (let i = 0; i < want.length; i++) wantById[want[i].id] = want[i];
    const haveById = {};
    const removeRuleIds = [];
    for (let i = 0; i < ours.length; i++) {
      const r = ours[i];
      haveById[r.id] = r;
      const w = wantById[r.id];
      if (!w || JSON.stringify(r) !== JSON.stringify(w)) removeRuleIds.push(r.id);
    }
    const addRules = want.filter(function(w) {
      return !haveById[w.id] || removeRuleIds.indexOf(w.id) !== -1;
    });
    return { removeRuleIds, addRules };
  }

  // src/app/net-block/index.js
  var NET_BLOCK_STORE_KEY = "sfNetBlockHosts";
  function createNetBlockService(p) {
    const dnr = p.dnr || null;
    const session = p.session || null;
    const runtime = p.runtime || null;
    const log = typeof p.log === "function" ? p.log : function() {
    };
    const now = typeof p.now === "function" ? p.now : function() {
      return Date.now();
    };
    const getSettings = p.getSettings;
    const isReleased = typeof p.isReleased === "function" ? p.isReleased : function() {
      return false;
    };
    let hosts = {};
    let hydrated = false;
    let warnedNoApi = false;
    let queue = Promise.resolve();
    function enqueue(fn) {
      const run = queue.then(function() {
        return fn();
      }, function() {
        return fn();
      });
      queue = run.then(function() {
      }, function() {
      });
      return run;
    }
    function callDnrCb(name, args) {
      return new Promise(function(resolve, reject) {
        let settled = false;
        const ok = function(v) {
          if (!settled) {
            settled = true;
            resolve(v);
          }
        };
        const bad = function(e) {
          if (!settled) {
            settled = true;
            reject(e || new Error("dnr_error"));
          }
        };
        const cb = function(res) {
          const err = runtime && runtime.lastError;
          if (err) bad(new Error(err.message || String(err)));
          else ok(res);
        };
        let ret;
        try {
          ret = dnr[name].apply(dnr, (args || []).concat([cb]));
        } catch (e) {
          bad(e);
          return;
        }
        if (ret && typeof ret.then === "function") {
          ret.then(ok, bad);
        }
      });
    }
    function callDnr(name, args) {
      if (!dnr || typeof dnr[name] !== "function") return Promise.reject(new Error("no_dnr_" + name));
      return callDnrCb(name, args).catch(function() {
        try {
          const ret = dnr[name].apply(dnr, args || []);
          if (ret && typeof ret.then === "function") return ret;
          return Promise.reject(new Error("dnr_no_promise"));
        } catch (e) {
          return Promise.reject(e);
        }
      });
    }
    function readStore() {
      return new Promise(function(resolve) {
        if (!session || typeof session.get !== "function") {
          resolve({});
          return;
        }
        try {
          session.get({ sfNetBlockHosts: {} }, function(r) {
            try {
              void (runtime && runtime.lastError);
            } catch (e) {
            }
            resolve(r && r.sfNetBlockHosts && typeof r.sfNetBlockHosts === "object" ? r.sfNetBlockHosts : {});
          });
        } catch (e) {
          resolve({});
        }
      });
    }
    function writeStore(map) {
      return new Promise(function(resolve) {
        if (!session || typeof session.set !== "function") {
          resolve();
          return;
        }
        try {
          session.set({ sfNetBlockHosts: map }, function() {
            try {
              void (runtime && runtime.lastError);
            } catch (e) {
            }
            resolve();
          });
        } catch (e) {
          resolve();
        }
      });
    }
    async function readSettings() {
      try {
        const s = getSettings ? await getSettings() : null;
        return s && s.netBlockDownloads === true;
      } catch (e) {
        return false;
      }
    }
    async function updateRules(desired) {
      if (!dnr || typeof dnr.getDynamicRules !== "function" || typeof dnr.updateDynamicRules !== "function") {
        if (!warnedNoApi) {
          warnedNoApi = true;
          log("[net-block] 宿主无 declarativeNetRequest，硬拦截未启用");
        }
        return false;
      }
      const existing = await callDnr("getDynamicRules", []);
      const diff = diffRules(existing || [], desired);
      if (!diff.removeRuleIds.length && !diff.addRules.length) return true;
      const arg = {};
      if (diff.removeRuleIds.length) arg.removeRuleIds = diff.removeRuleIds;
      if (diff.addRules.length) arg.addRules = diff.addRules;
      await callDnr("updateDynamicRules", [arg]);
      return true;
    }
    async function applyLocked() {
      const enabled = await readSettings();
      if (!enabled) {
        if (Object.keys(hosts).length) {
          hosts = {};
        }
        await writeStore({});
        try {
          await updateRules([]);
        } catch (e) {
          log("[net-block] 清理规则失败：" + (e && e.message || e));
        }
        return;
      }
      if (!hydrated) {
        const raw = await readStore();
        const pruned = pruneHosts(raw, now());
        if (JSON.stringify(raw) !== JSON.stringify(pruned)) await writeStore(pruned);
        hosts = pruned;
        hydrated = true;
      } else {
        const before = hosts;
        hosts = pruneHosts(hosts, now());
        if (JSON.stringify(before) !== JSON.stringify(hosts)) await writeStore(hosts);
      }
      const desired = buildRules(hosts);
      try {
        await updateRules(desired);
      } catch (e) {
        log("[net-block] 更新规则失败：" + (e && e.message || e));
      }
    }
    function sync() {
      return enqueue(async function() {
        hydrated = false;
        await applyLocked();
      });
    }
    function noteDangerHost(host) {
      const h = normalizeHost(host);
      if (!h || !dnr) return Promise.resolve(false);
      return enqueue(async function() {
        const enabled = await readSettings();
        if (!enabled) return false;
        if (isReleased(h)) return false;
        if (!hydrated) {
          hosts = pruneHosts(await readStore(), now());
          hydrated = true;
        }
        const r = addHost(hosts, h, now(), HOST_TTL_MS);
        if (r.changed) {
          hosts = r.map;
          await writeStore(hosts);
        }
        await applyLocked();
        return r.changed;
      });
    }
    function releaseHost(host) {
      const h = normalizeHost(host);
      if (!h) return Promise.resolve(false);
      return enqueue(async function() {
        if (!hydrated) {
          hosts = pruneHosts(await readStore(), now());
          hydrated = true;
        }
        const r = removeHost(hosts, h);
        if (r.changed) {
          hosts = r.map;
          await writeStore(hosts);
        }
        await applyLocked();
        return r.changed;
      });
    }
    return {
      sync,
      noteDangerHost,
      releaseHost,
      /* 诊断 / 测试用：当前内存里的主机表快照 */
      peekHosts: function() {
        return Object.assign({}, hosts);
      }
    };
  }

  // src/data/serp-labels-config.js
  var SERP_REPORT_ENDPOINT_CODES = [104, 116, 116, 112, 115, 58, 47, 47, 97, 112, 105, 46, 115, 105, 108, 118, 101, 114, 102, 111, 120, 98, 108, 111, 99, 107, 101, 114, 46, 100, 112, 100, 110, 115, 46, 111, 114, 103];
  var SERP_REPORT_SECRET_CODES = [100, 101, 102, 51, 50, 98, 54, 101, 50, 101, 50, 52, 54, 51, 54, 98, 99, 101, 50, 49, 101, 101, 102, 97, 101, 52, 101, 97, 53, 48, 53, 99, 53, 54, 49, 54, 48, 50, 53, 51, 48, 102, 52, 102, 50, 101, 101, 48, 97, 98, 57, 56, 51, 51, 49, 98, 49, 55, 50, 98, 49, 55, 49, 97];

  // src/i18n/lang.js
  var LANG_ZH = "zh_CN";
  var LANG_EN = "en_US";
  var DEFAULT_LANG = LANG_ZH;
  function normalizeLang(v) {
    const s = String(v == null ? "" : v).trim().toLowerCase().replace(/-/g, "_");
    if (!s) return DEFAULT_LANG;
    const head = s.split("_")[0];
    if (head === "en") return LANG_EN;
    if (head === "zh") return LANG_ZH;
    return DEFAULT_LANG;
  }
  function isEnglish(v) {
    return normalizeLang(v) === LANG_EN;
  }
  function isLegacyLang(v) {
    const s = String(v == null ? "" : v).trim();
    return s === "zh" || s === "en";
  }

  // src/app/bg-i18n/index.js
  var LANG_KEY = "uiLang";
  function createBgI18n(p) {
    const storage = p && p.storage || null;
    const onChanged = p && p.onChanged || null;
    let lang = normalizeLang(null);
    function apply(raw) {
      const next = normalizeLang(raw);
      const changed = next !== lang;
      lang = next;
      if (isLegacyLang(raw) && storage && typeof storage.set === "function") {
        try {
          storage.set({ [LANG_KEY]: next });
        } catch (e) {
        }
      }
      return changed;
    }
    try {
      if (storage) {
        storage.get(LANG_KEY, function(r) {
          apply(r && r[LANG_KEY]);
        });
      }
      if (onChanged) {
        onChanged.addListener(function(changes, area) {
          if (area !== "sync" || !changes || !changes[LANG_KEY]) return;
          apply(changes[LANG_KEY].newValue);
        });
      }
    } catch (e) {
    }
    return {
      get lang() {
        return lang;
      },
      // t('中文', 'English')
      t: function(zh, en) {
        return isEnglish(lang) ? en : zh;
      }
    };
  }

  // src/app/intel-threat/index.js
  var intel_threat_exports = {};
  __export(intel_threat_exports, {
    createProviders: () => createProviders,
    netapiReasonLabel: () => netapiReasonLabel,
    urlhausThreatLabel: () => urlhausThreatLabel
  });

  // src/app/intel-threat/vt.js
  function createVtProvider(env) {
    const doFetch = env.fetch;
    const t = env.t;
    const urlIdOf2 = env.urlIdOf;
    const classifyEngines2 = env.classifyEngines;
    function vtVerdictText(cls) {
      const hits = cls.hits;
      const fmt = function(a) {
        if (!a.length) return "";
        const head = a.slice(0, 4).join(t("、", ", "));
        return a.length > 4 ? head + t(" 等 " + a.length + " 个", " and " + a.length + " in total") : head;
      };
      const topHits = hits.top, secHits = hits.second, nicheHits = hits.niche, otherHits = hits.other;
      if (topHits.length >= 2) {
        return t(
          "VirusTotal：请提高警惕（顶级引擎 " + topHits.length + " 个检出：" + fmt(topHits) + "）",
          "VirusTotal: be very careful — " + topHits.length + " top-tier engine(s) flagged it: " + fmt(topHits)
        );
      }
      if (topHits.length === 1 || secHits.length >= 3) {
        const why = [];
        if (topHits.length === 1) why.push(t("顶级引擎检出：" + topHits[0], "top-tier engine flagged it: " + topHits[0]));
        if (secHits.length) {
          why.push(t(
            "二级引擎 " + secHits.length + " 个检出" + (secHits.length <= 4 ? "：" + fmt(secHits) : ""),
            secHits.length + " second-tier engine(s) flagged it" + (secHits.length <= 4 ? ": " + fmt(secHits) : "")
          ));
        }
        return t(
          "VirusTotal：请保持谨慎，不要点击来路不明的链接（" + why.join(t("；", "; ")) + "）",
          "VirusTotal: be cautious and do not click links from unknown sources (" + why.join("; ") + ")"
        );
      }
      if (nicheHits.length) {
        return t(
          "VirusTotal：可能是误报（仅 " + nicheHits.length + " 个小众引擎检出：" + fmt(nicheHits) + "）",
          "VirusTotal: likely a false positive (only " + nicheHits.length + " niche engine(s) flagged it: " + fmt(nicheHits) + ")"
        );
      }
      if (secHits.length) {
        return t(
          "VirusTotal：可能是误报（仅 " + secHits.length + " 个二级引擎检出：" + fmt(secHits) + "）",
          "VirusTotal: likely a false positive (only " + secHits.length + " second-tier engine(s) flagged it: " + fmt(secHits) + ")"
        );
      }
      if (otherHits.length) {
        return t(
          "VirusTotal：可能是误报（仅 " + otherHits.length + " 个未分级引擎检出：" + fmt(otherHits) + "）",
          "VirusTotal: likely a false positive (only " + otherHits.length + " unrated engine(s) flagged it: " + fmt(otherHits) + ")"
        );
      }
      return t(
        "VirusTotal：可能是误报（检出引擎均不在分级名单内）",
        "VirusTotal: likely a false positive (none of the engines that flagged it are on the tier list)"
      );
    }
    async function query(domain, apiKey, pageUrl) {
      if (!apiKey) return { error: true, reason: "no_key" };
      const key = String(apiKey).trim();
      if (!key) return { error: true, reason: "no_key" };
      const headers = { "x-apikey": key };
      const tasks = [
        doFetch("https://www.virustotal.com/api/v3/domains/" + encodeURIComponent(domain), { headers })
      ];
      let urlId = null;
      if (pageUrl && /^https?:\/\//i.test(pageUrl)) {
        try {
          urlId = urlIdOf2(pageUrl);
        } catch (e) {
          urlId = null;
        }
      }
      if (urlId) {
        tasks.push(doFetch("https://www.virustotal.com/api/v3/urls/" + encodeURIComponent(urlId), { headers }));
      }
      const settled = await Promise.allSettled(tasks);
      const domRes = settled[0];
      const urlRes = settled[1];
      let domAttr = null, domErr = null;
      if (domRes && domRes.status === "fulfilled") {
        const r = domRes.value;
        if (r.status === 401 || r.status === 403) return { error: true, status: r.status, reason: "auth", detail: t("API Key 无效或权限不足", "Invalid API key or insufficient permission") };
        if (!r.ok) domErr = { status: r.status };
        else {
          const j = await r.json().catch(function() {
            return null;
          });
          domAttr = j && j.data && j.data.attributes || null;
        }
      } else {
        domErr = { status: 0, reason: "network" };
      }
      let urlAttr = null, urlErr = null;
      if (urlId && urlRes && urlRes.status === "fulfilled") {
        const r = urlRes.value;
        if (r.status === 401 || r.status === 403) return { error: true, status: r.status, reason: "auth", detail: t("API Key 无效或权限不足", "Invalid API key or insufficient permission") };
        if (!r.ok) urlErr = { status: r.status };
        else {
          const j = await r.json().catch(function() {
            return null;
          });
          urlAttr = j && j.data && j.data.attributes || null;
        }
      }
      const domStats = domAttr && domAttr.last_analysis_stats || null;
      const urlStats = urlAttr && urlAttr.last_analysis_stats || null;
      const flaggedOf = function(s) {
        if (!s) return 0;
        return (s.malicious || 0) + (s.suspicious || 0);
      };
      const totalOf = function(s) {
        if (!s) return 0;
        return (s.malicious || 0) + (s.suspicious || 0) + (s.harmless || 0) + (s.undetected || 0) + (s.timeout || 0);
      };
      const flaggedDom = flaggedOf(domStats), flaggedUrl = flaggedOf(urlStats);
      let stats = null, srcLabel = "", attr = null;
      if (flaggedUrl > 0) {
        stats = urlStats;
        attr = urlAttr;
        srcLabel = t("网址", "URL");
      } else if (flaggedDom > 0) {
        stats = domStats;
        attr = domAttr;
        srcLabel = t("域名", "domain");
      }
      if (stats) {
        const malicious = stats.malicious || 0;
        const suspicious = stats.suspicious || 0;
        const total = totalOf(stats) || 1;
        const flagged = malicious + suspicious;
        const cls = classifyEngines2(attr && attr.last_analysis_results);
        const tierNote = cls ? t(
          "（顶级 " + cls.hits.top.length + " / 二级 " + cls.hits.second.length + " / 小众 " + cls.hits.niche.length + " / 未分级 " + cls.hits.other.length + "）",
          " (top " + cls.hits.top.length + " / second " + cls.hits.second.length + " / niche " + cls.hits.niche.length + " / unrated " + cls.hits.other.length + ")"
        ) : "";
        return {
          malicious: true,
          score: flagged,
          scoreMax: total,
          src: srcLabel,
          vtLevel: cls ? cls.level : "",
          verdictText: cls ? vtVerdictText(cls) : "",
          engines: cls && Array.isArray(cls.engines) ? cls.engines : [],
          detail: t(
            "来源=" + srcLabel + "，恶意 " + malicious + " / 可疑 " + suspicious + " / 共 " + total + " 个引擎，评分 " + flagged + "/" + total + tierNote,
            "Source: " + srcLabel + "; malicious " + malicious + " / suspicious " + suspicious + " of " + total + " engines; score " + flagged + "/" + total + tierNote
          )
        };
      }
      const authErr = domErr && (domErr.status === 401 || domErr.status === 403) || urlErr && (urlErr.status === 401 || urlErr.status === 403);
      if (authErr) return { error: true, status: 401, reason: "auth", detail: t("API Key 无效或权限不足", "Invalid API key or insufficient permission") };
      const httpErr = domErr && domErr.status && domErr.status !== 200 || urlErr && urlErr.status && urlErr.status !== 200;
      if (httpErr) return { error: true, status: domErr && domErr.status || urlErr && urlErr.status || 0, reason: "http" };
      return { malicious: false };
    }
    return {
      id: "virustotal",
      name: "VirusTotal",
      hasScore: true,
      encryptsKey: true,
      // Key 以 AES-GCM 密文落盘，查询前由 handler 解密（明文不出后台）
      query
    };
  }

  // src/app/intel-threat/fields.js
  var URLHAUS_THREAT_LABELS = {
    malware_download: "恶意软件下载",
    malware_upload: "恶意软件上传",
    malware: "恶意软件",
    malware_distribution: "恶意软件分发",
    phishing: "钓鱼站点",
    botnet_cc: "僵尸网络 C2",
    botnet: "僵尸网络",
    c2: "C2 服务器",
    ransomware: "勒索软件",
    loader: "加载器",
    dropper: "释放器",
    exploit: "漏洞利用",
    "exploit kit": "漏洞利用套件",
    scam: "诈骗",
    spam: "垃圾邮件",
    ddos: "DDoS 攻击源",
    "malicious url": "恶意网址"
  };
  var URLHAUS_THREAT_LABELS_EN = {
    malware_download: "Malware download",
    malware_upload: "Malware upload",
    malware: "Malware",
    malware_distribution: "Malware distribution",
    phishing: "Phishing",
    botnet_cc: "Botnet C2",
    botnet: "Botnet",
    c2: "C2 server",
    ransomware: "Ransomware",
    loader: "Loader",
    dropper: "Dropper",
    exploit: "Exploit",
    "exploit kit": "Exploit kit",
    scam: "Scam",
    spam: "Spam",
    ddos: "DDoS source",
    "malicious url": "Malicious URL"
  };
  function urlhausThreatLabel(raw, t) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const k = s.toLowerCase();
    return t(URLHAUS_THREAT_LABELS[k] || s, URLHAUS_THREAT_LABELS_EN[k] || s);
  }
  var NETAPI_REASON_LABELS = {
    phishing: "钓鱼",
    malware: "恶意软件",
    malware_distribution: "恶意软件分发",
    c2: "命令与控制服务器",
    botnet: "僵尸网络",
    ransomware: "勒索软件",
    exploit: "漏洞利用",
    spam: "垃圾邮件",
    scam: "诈骗",
    brute_force: "暴力破解",
    scanning: "扫描探测",
    compromised: "站点失陷"
  };
  var NETAPI_REASON_LABELS_EN = {
    phishing: "Phishing",
    malware: "Malware",
    malware_distribution: "Malware distribution",
    c2: "C2 server",
    botnet: "Botnet",
    ransomware: "Ransomware",
    exploit: "Exploit",
    spam: "Spam",
    scam: "Scam",
    brute_force: "Brute force",
    scanning: "Scanning",
    compromised: "Compromised site"
  };
  function netapiReasonLabel(raw, t) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const k = s.toLowerCase();
    return t(NETAPI_REASON_LABELS[k] || s, NETAPI_REASON_LABELS_EN[k] || s);
  }

  // src/app/intel-threat/urlhaus.js
  function createUrlhausProvider(env) {
    const doFetch = env.fetch;
    const t = env.t;
    const fmtIntelDate2 = env.fmtIntelDate;
    async function query(domain, apiKey, pageUrl) {
      const headers = { "Content-Type": "application/x-www-form-urlencoded" };
      const tasks = [
        { kind: "host", p: doFetch("https://urlhaus-api.abuse.ch/v1/host/", { method: "POST", headers, body: "host=" + encodeURIComponent(domain) }) }
      ];
      if (pageUrl && /^https?:\/\//i.test(pageUrl)) {
        tasks.push({ kind: "url", p: doFetch("https://urlhaus-api.abuse.ch/v1/url/", { method: "POST", headers, body: "url=" + encodeURIComponent(pageUrl) }) });
      }
      const settled = await Promise.allSettled(tasks.map(function(x) {
        return x.p;
      }));
      let hostHit = null, urlHit = null;
      for (let i = 0; i < settled.length; i++) {
        const s = settled[i];
        if (!s || s.status !== "fulfilled") continue;
        let j = null;
        try {
          j = await s.value.json();
        } catch (e) {
          continue;
        }
        if (!j || j.query_status !== "ok") continue;
        if (tasks[i].kind === "url") urlHit = j;
        else hostHit = j;
      }
      if (!hostHit && !urlHit) return { malicious: false };
      const threats = [];
      const addThreat = function(x) {
        const v = String(x || "").trim();
        if (v && threats.indexOf(v) < 0) threats.push(v);
      };
      const dates = [];
      let onlineCount = 0, offlineCount = 0, exactOnline = false, exactOffline = false;
      if (hostHit) {
        const list = Array.isArray(hostHit.urls) ? hostHit.urls : [];
        list.forEach(function(u) {
          if (!u) return;
          const st = String(u.url_status || "").toLowerCase();
          if (st === "online") onlineCount++;
          else if (st) offlineCount++;
          addThreat(u.threat);
          if (u.date_added) dates.push(String(u.date_added));
        });
        const rep = Number(hostHit.urls_online);
        if (isFinite(rep) && rep > onlineCount) onlineCount = rep;
        const totalRep = Number(hostHit.url_count);
        if (isFinite(totalRep) && totalRep > onlineCount + offlineCount) offlineCount = totalRep - onlineCount;
        if (hostHit.firstseen) dates.push(String(hostHit.firstseen));
      }
      if (urlHit) {
        const st = String(urlHit.url_status || "").toLowerCase();
        if (st === "online") exactOnline = true;
        else if (st) exactOffline = true;
        addThreat(urlHit.threat);
        if (urlHit.date_added) dates.push(String(urlHit.date_added));
      }
      const onlineTotal = onlineCount + (exactOnline && onlineCount === 0 ? 1 : 0);
      const active = onlineTotal > 0;
      const totalCount = onlineTotal + offlineCount;
      const recent = dates.slice().sort().slice(-1)[0] || "";
      const recentStr = fmtIntelDate2(recent);
      const threatStr = threats.map(function(x) {
        return urlhausThreatLabel(x, t);
      }).filter(Boolean).join("、");
      const targetLabel = exactOnline || exactOffline ? t("精确 URL", "exact URL") : t("主机", "host");
      const facts = [
        t("数据来源：URLhaus（abuse.ch）", "Source: URLhaus (abuse.ch)"),
        t("查询目标：" + targetLabel, "Queried target: " + targetLabel),
        t(
          "在线恶意 URL：" + onlineTotal + " 条" + (exactOnline ? "（当前网址在列）" : ""),
          "Online malicious URLs: " + onlineTotal + (exactOnline ? " (current URL listed)" : "")
        ),
        t("历史记录（已离线）：" + offlineCount + " 条", "History (offline): " + offlineCount),
        t("威胁类型：" + (threatStr || "未标注"), "Threat type: " + (threatStr || "unlabeled")),
        recentStr ? t("最近记录：" + recentStr, "Last seen: " + recentStr) : ""
      ].filter(Boolean);
      if (active) {
        return {
          malicious: true,
          active: true,
          stale: false,
          verdictText: t(
            "URLhaus：当前存在活跃的恶意内容关联记录（在线 " + onlineTotal + " 条）",
            "URLhaus: active records link this to malicious content (" + onlineTotal + " online)"
          ),
          detail: t(
            "在线 " + onlineTotal + " / 已离线 " + offlineCount + " 条" + (threatStr ? "，" + threatStr : "") + (recentStr ? "，最近 " + recentStr : ""),
            onlineTotal + " online / " + offlineCount + " offline" + (threatStr ? "; " + threatStr : "") + (recentStr ? "; last seen " + recentStr : "")
          ),
          facts
        };
      }
      return {
        malicious: true,
        active: false,
        stale: true,
        // 仅历史记录：内容脚本据此降级为琥珀配色 + 限定措辞
        verdictText: t(
          "URLhaus：该地址曾被标记为恶意内容分发（最后记录于 " + (recentStr || "未知日期") + "），目前无活跃记录，仅供参考",
          "URLhaus: this address was once flagged for distributing malicious content (last seen " + (recentStr || "on an unknown date") + "); no active records now — for reference only"
        ),
        detail: t(
          "仅历史记录 " + (totalCount || 1) + " 条（均已离线）" + (threatStr ? "，" + threatStr : ""),
          "History only: " + (totalCount || 1) + " record(s), all offline" + (threatStr ? "; " + threatStr : "")
        ),
        facts
      };
    }
    return {
      id: "urlhaus",
      name: "URLhaus",
      hasScore: false,
      order: 1,
      query
    };
  }

  // src/app/intel-threat/netapi.js
  function createNetapiProvider(env) {
    const doFetch = env.fetch;
    const t = env.t;
    const fmtIntelDate2 = env.fmtIntelDate;
    const now = env.now || function() {
      return Date.now();
    };
    const reasonLabel = env.netapiReasonLabel || netapiReasonLabel;
    async function query(domain, apiKey, pageUrl) {
      let res;
      try {
        res = await doFetch("https://netapi.com/api-json/?method=compromised-check&value=" + encodeURIComponent(domain));
      } catch (e) {
        return { error: true, reason: "network", detail: String(e && e.message || e) };
      }
      if (!res.ok) {
        if (res.status === 429) return { error: true, status: 429, reason: "ratelimit" };
        return { error: true, status: res.status, reason: "http" };
      }
      let j = null;
      try {
        j = await res.json();
      } catch (e) {
        return { error: true, reason: "json" };
      }
      if (j && j.error) {
        return { error: true, reason: "api", detail: j.error && j.error.message || t("NetAPI 查询错误", "NetAPI query error") };
      }
      if (!j) return { malicious: false };
      const listedNow = j.listed_now === true;
      const listedEver = j.listed_ever === true;
      if (!listedNow && !listedEver) return { malicious: false };
      const firstStr = fmtIntelDate2(j.first_seen);
      const lastStr = fmtIntelDate2(j.last_seen);
      const reasonRaw = String(j.block_reason || "").trim();
      const reasonZh = reasonLabel(reasonRaw, t);
      const matched = String(j.matched_value || "").trim();
      const facts = [
        t("数据来源：NetAPI（compromised-check）", "Source: NetAPI (compromised-check)"),
        t(
          "监控状态：" + (listedNow ? "当前在列（24 小时内被报告）" : "仅历史记录（当前未在列表中）"),
          "Watchlist status: " + (listedNow ? "currently listed (reported within 24h)" : "history only (not listed now)")
        ),
        firstStr ? t("首次记录：" + firstStr, "First seen: " + firstStr) : "",
        lastStr ? t("最近记录：" + lastStr, "Last seen: " + lastStr) : "",
        reasonRaw ? t(
          "来源标签：" + reasonZh + (reasonZh !== reasonRaw ? "（" + reasonRaw + "）" : ""),
          "Source label: " + reasonZh + (reasonZh !== reasonRaw ? " (" + reasonRaw + ")" : "")
        ) : "",
        matched && matched.toLowerCase() !== String(domain || "").toLowerCase() ? t("匹配值：" + matched, "Matched value: " + matched) : "",
        t(
          "说明：域名出现在失陷名单中，可能是站点被入侵后被动托管了恶意内容，不代表持有者存在恶意意图",
          "Note: the domain appears on a compromise list; the site may be hosting malicious content after being hacked, which does not imply malicious intent by its owner"
        )
      ].filter(Boolean);
      if (listedNow) {
        return {
          malicious: true,
          active: true,
          stale: false,
          verdictText: t(
            "NetAPI：该域名近期（24 小时内）出现在威胁情报监控列表中，可能为被入侵的受害者站点，请谨慎",
            "NetAPI: this domain appeared on the threat-intel watchlist within the last 24 hours — it may be a compromised victim site, treat it with caution"
          ),
          detail: t(
            "当前在列" + (reasonZh ? "，来源标签：" + reasonZh : "") + (lastStr ? "，最近记录 " + lastStr : ""),
            "Currently listed" + (reasonZh ? "; source label: " + reasonZh : "") + (lastStr ? "; last seen " + lastStr : "")
          ),
          facts
        };
      }
      const ts = Date.parse(String(j.last_seen || "")) || Date.parse(String(j.first_seen || ""));
      const withinYear = isFinite(ts) && now() - ts < 365 * 24 * 3600 * 1e3;
      if (!withinYear) return { malicious: false };
      return {
        malicious: true,
        active: false,
        stale: true,
        verdictText: t(
          "NetAPI：该域名有历史失陷记录（最近一次 " + (lastStr || "未知日期") + "），当前未在监控列表中，仅供参考",
          "NetAPI: this domain has a past compromise record (last seen " + (lastStr || "on an unknown date") + ") but is not on the watchlist now — for reference only"
        ),
        detail: t(
          "仅历史记录，当前未在列" + (reasonZh ? "，来源标签：" + reasonZh : ""),
          "History only; not listed now" + (reasonZh ? "; source label: " + reasonZh : "")
        ),
        facts
      };
    }
    return {
      id: "netapi",
      name: "NetAPI",
      hasScore: false,
      order: 2,
      query
    };
  }

  // src/app/intel-threat/gsb.js
  function createGsbProvider(env) {
    const doFetch = env.fetch;
    const t = env.t;
    async function query(domain, apiKey, pageUrl) {
      if (!apiKey) return { error: true, reason: "no_key" };
      const key = String(apiKey).trim();
      if (!key) return { error: true, reason: "no_key" };
      const targetUrl = pageUrl && /^https?:\/\//i.test(pageUrl) ? pageUrl : "http://" + domain + "/";
      const url = "https://safebrowsing.googleapis.com/v4/threatMatches:find?key=" + encodeURIComponent(key);
      const body = {
        client: { clientId: "silverfoxblocker", clientVersion: "1.0.6" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
          platformTypes: ["WINDOWS", "ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: [{ url: targetUrl }]
        }
      };
      let res;
      try {
        res = await doFetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
      } catch (e) {
        return { error: true, reason: "network", detail: String(e && e.message || e) };
      }
      if (!res.ok) {
        if (res.status === 400) return { error: true, status: 400, reason: "auth", detail: t(
          "API Key 无效或请求被拒（请检查 Google Cloud 控制台中该 Key 是否启用 Safe Browsing API 且未限制来源）",
          "Invalid API key or request rejected (check that this key has the Safe Browsing API enabled in Google Cloud Console and is not restricted by origin)"
        ) };
        if (res.status === 403) return { error: true, status: 403, reason: "auth", detail: t("API Key 权限不足或配额耗尽", "API key lacks permission or the quota is exhausted") };
        return { error: true, status: res.status, reason: "http" };
      }
      let j = null;
      try {
        j = await res.json();
      } catch (e) {
        return { error: true, reason: "json" };
      }
      if (j && Array.isArray(j.matches) && j.matches.length > 0) {
        const types = j.matches.map(function(m) {
          return (m.threatType || "").toLowerCase();
        }).filter(Boolean);
        const uniq = types.filter(function(x, i) {
          return types.indexOf(x) === i;
        });
        const labelMap = {
          "malware": ["恶意软件", "Malware"],
          "social_engineering": ["钓鱼/社工", "Phishing / social engineering"],
          "unwanted_software": ["潜在多余软件", "Unwanted software"],
          "potentially_harmful_application": ["可能有害的程序", "Potentially harmful application"],
          "api_abuse": ["API 滥用", "API abuse"]
        };
        const typeLabels = uniq.map(function(x) {
          const pair = labelMap[x];
          return pair ? t(pair[0], pair[1]) : x;
        });
        return {
          malicious: true,
          soft: true,
          // 软判定：横幅必须用「疑似/可能」措辞，不断言「该网站不安全」
          detail: t(
            "Google 安全浏览疑似将其标记为存在风险（类型=" + (typeLabels.join("/") || "未知") + "）。此判定来自谷歌威胁情报库，仅供参考，不代表本扩展断言该网站已确认不安全。",
            "Google Safe Browsing appears to flag this as risky (type=" + (typeLabels.join("/") || "unknown") + "). This comes from Google threat intelligence and is for reference only; it is not an assertion by this extension that the site is unsafe."
          )
        };
      }
      return { malicious: false };
    }
    return {
      id: "googlesafebrowsing",
      name: "Google Safe Browsing",
      hasScore: false,
      order: 3,
      // 显示在 NetAPI(2) 下方
      encryptsKey: true,
      // 提示 sf-intel-query handler 在调用前先解密 apiKey
      query
    };
  }

  // src/app/intel-threat/index.js
  function createProviders(env) {
    const e = env || {};
    const t = e.t;
    const fmtIntelDate2 = e.fmtIntelDate;
    return [
      createVtProvider({ fetch: e.fetch, t, urlIdOf: e.urlIdOf, classifyEngines: e.classifyEngines }),
      createUrlhausProvider({ fetch: e.fetch, t, fmtIntelDate: fmtIntelDate2 }),
      createNetapiProvider({ fetch: e.fetch, t, fmtIntelDate: fmtIntelDate2, netapiReasonLabel, now: e.now }),
      createGsbProvider({ fetch: e.fetch, t })
    ];
  }

  // src/app/rescue/index.js
  var rescue_exports = {};
  __export(rescue_exports, {
    SF_360_SOURCES: () => SF_360_SOURCES,
    SF_HRKILL_SERVERS: () => SF_HRKILL_SERVERS,
    createRescue: () => createRescue
  });

  // src/domain/rescue/name-360.js
  var NAME_RE = /360c[0o]?mpkill_?5\.1\.(\d+)\.(\d{4})-(\d{4})\.zip/i;
  var PATH_RE = /((?:\/\/|https?:\/\/)[^"'\s<>]*?\/)?(360c[0o]?mpkill_?5\.1\.\d+\.\d{4}-\d{4}\.zip)/ig;
  function normalize360Url(raw) {
    const s = (raw || "").trim();
    if (s.indexOf("//") === 0) return "https:" + s;
    return s;
  }
  function parse360Name(name) {
    const m = NAME_RE.exec(name || "");
    if (!m) return null;
    return { bits: parseInt(m[1], 10), build: parseInt(m[2], 10), name };
  }
  function pathRe() {
    PATH_RE.lastIndex = 0;
    return PATH_RE;
  }

  // src/domain/rescue/budata.js
  function decode360Budata(raw, atobFn, TextDecoderCtor) {
    try {
      const parts = String(raw).split("|||");
      const decoded = [];
      for (let i = 0; i < parts.length; i++) {
        const p = (parts[i] || "").trim();
        if (!p) continue;
        try {
          const pad = -p.length % 4;
          const bin = atobFn(p + (pad > 0 ? "=".repeat(pad) : ""));
          const bytes = Uint8Array.from(bin, function(c) {
            return c.charCodeAt(0);
          });
          decoded.push(new TextDecoderCtor("utf-8").decode(bytes));
        } catch (e) {
          decoded.push("");
        }
      }
      if (!decoded.length) return "";
      const head = decoded[0];
      const rest = decoded.slice(1);
      if (head.endsWith(":") || head.endsWith("://")) return head + "//" + rest.join("/");
      if (head.indexOf("//") === 0) return "https:" + head;
      return head + "/" + rest.join("/");
    } catch (e) {
      return "";
    }
  }
  var BUDATA_RE = /bu-data="([^"]+)"/g;
  function budataRe() {
    BUDATA_RE.lastIndex = 0;
    return BUDATA_RE;
  }

  // src/domain/rescue/hrkill.js
  var SEED_FALLBACK = 200;
  var UPPER_SPAN = 2e3;
  async function findHighestVersion(seed, exists) {
    const start = seed && seed > 0 ? seed : SEED_FALLBACK;
    let lo, hi;
    if (await exists(start)) {
      lo = start;
      hi = start + UPPER_SPAN;
    } else {
      lo = 1;
      hi = start - 1;
      if (hi < lo) return { ok: false, reason: "seed_missing" };
    }
    let last = null;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (await exists(mid)) {
        last = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (last == null) return { ok: false, reason: "none_found" };
    const srv = await exists(last);
    if (!srv) return { ok: false, reason: "verify_failed" };
    return { ok: true, version: last, server: srv };
  }
  function hrkillFileName(v) {
    return "hrkill_unsign-1.0.0." + v + ".exe";
  }
  function hrkillUrl(server, v) {
    return "https://" + server + ".huorong.cn/hrkill/" + hrkillFileName(v);
  }
  var VERSION_RE = /hrkill_unsign-1\.0\.0\.(\d+)\.exe$/i;
  function parseHrkillVersion(url) {
    const m = VERSION_RE.exec(url || "");
    return m ? parseInt(m[1], 10) : null;
  }

  // src/domain/rescue/msert.js
  var MSERT_PAGE = "https://learn.microsoft.com/en-us/defender-endpoint/safety-scanner-download";
  var MSERT_TEXT_64 = "Download Microsoft Safety Scanner (64-bit)";
  function parseMsertUrl(html) {
    if (!html || typeof html !== "string") return "";
    const at = html.indexOf(MSERT_TEXT_64);
    if (at < 0) return "";
    const head = html.slice(Math.max(0, at - 2e3), at);
    const reTag = /<a\b([^>]*)>/g;
    let tag = null, m;
    while (m = reTag.exec(head)) tag = m[1];
    if (!tag) return "";
    const h = /\bhref\s*=\s*"([^"]*)"/i.exec(tag) || /\bhref\s*=\s*'([^']*)'/i.exec(tag);
    if (!h) return "";
    let url = h[1].trim();
    if (url.charAt(0) === "/") url = "https://learn.microsoft.com" + url;
    if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
    return "";
  }

  // src/app/rescue/index.js
  var SF_360_SOURCES = [
    { name: "官网", url: "https://weishi.360.cn/jijiuxiang/index.html" },
    { name: "软件宝库", url: "https://baoku.360.cn/aqsd/221.html" }
  ];
  var SF_HRKILL_SERVERS = ["down3", "down7", "update", "down2", "down-tencent"];
  var HTML_TIMEOUT_MS = 15e3;
  var PROBE_TIMEOUT_MS2 = 6e3;
  function createRescue(env) {
    const doFetch = env.fetch;
    const downloads = env.downloads;
    const runtime = env.runtime;
    const schedule = env.setTimeout;
    const unschedule = env.clearTimeout;
    const AbortCtl = env.AbortController;
    const atobFn = env.atob;
    const TextDecoderCtor = env.TextDecoder;
    const UA = env.ua;
    async function fetchHtml(url) {
      try {
        const ctrl = new AbortCtl();
        const t = schedule(function() {
          ctrl.abort();
        }, HTML_TIMEOUT_MS);
        const resp = await doFetch(url, { headers: { "User-Agent": UA }, signal: ctrl.signal });
        unschedule(t);
        const bytes = new Uint8Array(await resp.arrayBuffer());
        let text = "";
        try {
          text = new TextDecoderCtor("utf-8").decode(bytes);
        } catch (e) {
        }
        if (!text) return "";
        if (/\uFFFD/.test(text) && /[\u0080-\u00ff]/.test(text)) {
          try {
            text = new TextDecoderCtor("gbk").decode(bytes);
          } catch (e2) {
          }
        }
        return text;
      } catch (e) {
        return "";
      }
    }
    function extractCandidates(sourceName, html) {
      const out = [];
      if (!html) return out;
      const bitsText = function(x) {
        return x === 0 ? "32位" : x === 64 ? "64位" : "未知";
      };
      const rePath = pathRe();
      let m;
      while (m = rePath.exec(html)) {
        const prefix = m[1] || "";
        const fname = m[2];
        if (!prefix) continue;
        const url = normalize360Url(prefix + fname);
        const p = parse360Name(fname);
        if (!p) continue;
        out.push({ source: sourceName, url, x: p.bits, yyyy: p.build, name: fname, bits: bitsText(p.bits) });
      }
      const reBu = budataRe();
      while (m = reBu.exec(html)) {
        const url = decode360Budata(m[1], atobFn, TextDecoderCtor);
        if (!url) continue;
        const fm = /\/([^/]+\.zip)$/i.exec(url);
        if (!fm) continue;
        const p = parse360Name(fm[1]);
        if (!p) continue;
        out.push({ source: sourceName, url, x: p.bits, yyyy: p.build, name: fm[1], bits: bitsText(p.bits) });
      }
      return out;
    }
    async function fetch360() {
      const all = [];
      for (let i = 0; i < SF_360_SOURCES.length; i++) {
        const src = SF_360_SOURCES[i];
        const html = await fetchHtml(src.url);
        const cands = extractCandidates(src.name, html);
        for (let j = 0; j < cands.length; j++) all.push(cands[j]);
      }
      const uniq = {};
      for (let i = 0; i < all.length; i++) {
        const c = all[i];
        const k = c.url.toLowerCase();
        if (!uniq[k]) {
          uniq[k] = c;
          uniq[k].sources = [c.source];
        } else if (uniq[k].sources.indexOf(c.source) < 0) uniq[k].sources.push(c.source);
      }
      const list = [];
      for (const key in uniq) {
        if (Object.prototype.hasOwnProperty.call(uniq, key)) list.push(uniq[key]);
      }
      const c64 = list.filter(function(c) {
        return c.x === 64;
      }).sort(function(a, b) {
        return b.yyyy - a.yyyy;
      });
      if (c64.length) {
        const best = c64[0];
        return { ok: true, url: best.url, filename: best.name, fallback: false };
      }
      return { ok: false, reason: "no_candidate" };
    }
    async function versionExists(v) {
      const checks = SF_HRKILL_SERVERS.map(function(server) {
        const url = hrkillUrl(server, v);
        return (async function() {
          try {
            const ctrl = new AbortCtl();
            const t = schedule(function() {
              ctrl.abort();
            }, PROBE_TIMEOUT_MS2);
            const resp = await doFetch(url, { method: "HEAD", signal: ctrl.signal });
            unschedule(t);
            if (resp.status === 200) return server;
            if (resp.status === 404) return null;
            const ctrl2 = new AbortCtl();
            const t2 = schedule(function() {
              ctrl2.abort();
            }, PROBE_TIMEOUT_MS2);
            const r2 = await doFetch(url, { method: "GET", headers: { "Range": "bytes=0-0" }, signal: ctrl2.signal });
            unschedule(t2);
            if (r2.status === 200 || r2.status === 206) return server;
            return null;
          } catch (e) {
            return null;
          }
        })();
      });
      const results = await Promise.all(checks);
      for (let i = 0; i < results.length; i++) if (results[i]) return results[i];
      return null;
    }
    async function fetchHrkill(seedVersion) {
      const r = await findHighestVersion(seedVersion, versionExists);
      if (!r.ok) return { ok: false, reason: r.reason };
      return {
        ok: true,
        url: hrkillUrl(r.server, r.version),
        filename: hrkillFileName(r.version),
        fallback: false
      };
    }
    async function resolveFwlink(url) {
      if (!url) return "";
      const ok = function(u) {
        return typeof u === "string" && /^https:\/\/definitionupdates\.microsoft\.com\//i.test(u) ? u : "";
      };
      try {
        const ctrl = new AbortCtl();
        const t = schedule(function() {
          ctrl.abort();
        }, PROBE_TIMEOUT_MS2);
        const resp = await doFetch(url, { method: "HEAD", redirect: "follow", signal: ctrl.signal });
        unschedule(t);
        const hit = ok(resp && resp.url);
        if (hit) return hit;
      } catch (e) {
      }
      try {
        const ctrl2 = new AbortCtl();
        const t2 = schedule(function() {
          ctrl2.abort();
        }, PROBE_TIMEOUT_MS2);
        const resp2 = await doFetch(url, { redirect: "follow", signal: ctrl2.signal });
        const hit2 = ok(resp2 && resp2.url);
        try {
          ctrl2.abort();
        } catch (e3) {
        }
        unschedule(t2);
        return hit2;
      } catch (e2) {
        return "";
      }
    }
    function msertX86(url) {
      return String(url || "").replace("arch=amd64", "arch=x86");
    }
    async function fetchMsert(fallbackDirect) {
      const html = await fetchHtml(MSERT_PAGE);
      const fwlink = parseMsertUrl(html);
      const direct = await resolveFwlink(fwlink);
      const url = direct || String(fallbackDirect || "");
      if (!url) return { ok: false, reason: "no_candidate" };
      return { ok: true, url, url32: msertX86(url), filename: "msert.exe", fallback: !direct };
    }
    function startDownload(url, filename) {
      return new Promise(function(resolve) {
        try {
          downloads.download({ url, filename, conflictAction: "uniquify" }, function() {
            const err = runtime && runtime.lastError;
            resolve(err ? err.message || "download_failed" : null);
          });
        } catch (e) {
          resolve(e && e.message || "download_failed");
        }
      });
    }
    function fallbackName(tool, fallbackUrl) {
      if (tool === "hrkill") {
        return hrkillFileName(parseHrkillVersion(fallbackUrl) || 172);
      }
      if (tool === "msert") return "msert.exe";
      return fallbackUrl.split("/").pop() || "360系统急救箱.zip";
    }
    function withAlt(tool, res) {
      if (tool === "msert" && res && res.url && !res.url32) res.url32 = msertX86(res.url);
      return res;
    }
    async function handle(msg) {
      const tool = msg && msg.tool;
      const fallbackUrl = msg && msg.fallbackUrl || "";
      try {
        let res;
        if (tool === "360") {
          res = await fetch360();
        } else if (tool === "hrkill") {
          const seed = parseHrkillVersion(fallbackUrl) || 200;
          res = await fetchHrkill(seed);
        } else if (tool === "msert") {
          res = await fetchMsert(fallbackUrl);
        } else {
          return { ok: false, error: "unknown_tool" };
        }
        if (res.ok) {
          const err = await startDownload(res.url, res.filename);
          if (err) res.downloadError = err;
          return withAlt(tool, res);
        }
        if (fallbackUrl) {
          const fname = fallbackName(tool, fallbackUrl);
          try {
            await startDownload(fallbackUrl, fname);
          } catch (e) {
          }
          return withAlt(tool, { ok: true, url: fallbackUrl, filename: fname, fallback: true, reason: res.reason || "fetch_failed" });
        }
        return { ok: false, error: res.reason || "fetch_failed" };
      } catch (e) {
        if (fallbackUrl) {
          const fname = tool === "msert" ? "msert.exe" : fallbackUrl.split("/").pop() || "rescue.bin";
          try {
            await startDownload(fallbackUrl, fname);
          } catch (e2) {
          }
          return withAlt(tool, { ok: true, url: fallbackUrl, filename: fname, fallback: true, reason: "exception" });
        }
        return { ok: false, error: e && e.message || "exception" };
      }
    }
    return {
      handle,
      // 以下四个只给测试用：差分要逐字段比对中间产物，而不是只看最终回包
      _extractCandidates: extractCandidates,
      _fetch360: fetch360,
      _fetchHrkill: fetchHrkill,
      _fetchMsert: fetchMsert,
      _resolveFwlink: resolveFwlink,
      _msertX86: msertX86,
      _versionExists: versionExists
    };
  }

  // src/app/resolver/index.js
  var resolver_exports = {};
  __export(resolver_exports, {
    RESOLVER_DEDUPE_MS: () => RESOLVER_DEDUPE_MS,
    RESOLVER_TIMEOUT_MS: () => RESOLVER_TIMEOUT_MS,
    createResolverFollow: () => createResolverFollow
  });

  // src/domain/resolver/looks-payload.js
  function looksLikePayload(url, classifyLink) {
    const u = String(url || "");
    if (/\.(exe|msi|zip|rar|7z|iso|img|apk|bat|cmd|scr|vbs|jar|dmg|pkg|tgz|tar|gz)(\?|#|$)/i.test(u)) return true;
    try {
      const t = classifyLink ? classifyLink(u) : "other";
      if (t === "exec" || t === "archive" || t === "cloud") return true;
      return /(\/dsluc|\/dsnw|\/dl\/|\/go\/|\/down(load)?\/|type=download)/i.test(u);
    } catch (e) {
      return false;
    }
  }
  function isSameSite(hitHost, fromReg, regOf) {
    if (!hitHost) return false;
    const hitReg = regOf(hitHost);
    return !!(hitReg && fromReg && hitReg === fromReg);
  }

  // src/app/resolver/follow.js
  var RESOLVER_TIMEOUT_MS = 5e3;
  var RESOLVER_DEDUPE_MS = 60 * 1e3;
  function createResolverFollow(env) {
    const webRequest = env.webRequest;
    const now = env.now || function() {
      return Date.now();
    };
    const settingsPeek = env.settingsPeek || function() {
      return null;
    };
    const parseHost = env.parseHost;
    const regDomain = env.regDomain;
    const learn = env.learn;
    const notifyTab = env.notifyTab;
    const redirectLearnCandidate2 = env.redirectLearnCandidate;
    const resolveByFetch = env.resolveByFetch || function() {
      return Promise.resolve("");
    };
    const log = env.log || function() {
    };
    const probes = /* @__PURE__ */ new Map();
    const recent = /* @__PURE__ */ new Map();
    function regOf(host) {
      try {
        return regDomain(String(host || "").toLowerCase());
      } catch (e) {
        return "";
      }
    }
    function end() {
      return false;
    }
    function isProbe() {
      return false;
    }
    function recordResult(abs, fromHost, fromReg, srcTabId, rawHit) {
      let hitHost = String(rawHit || "").toLowerCase();
      let hitUrl = hitHost ? "https://" + hitHost + "/" : "";
      if (hitHost && isSameSite(hitHost, fromReg, regOf)) {
        log("[resolver] 同域命中已忽略：" + hitHost + "（起点 " + abs + "，fetch）");
        hitHost = "";
        hitUrl = "";
      }
      if (!hitHost) {
        log("[resolver] 未命中/超时（fetch）：" + abs);
        return false;
      }
      try {
        learn(hitHost, { filename: "", from: fromHost, via: "resolver" });
      } catch (e) {
      }
      if (srcTabId != null) {
        try {
          notifyTab(srcTabId, { type: "sf-resolver-hit", host: hitHost, url: hitUrl || "", from: fromHost });
        } catch (e) {
        }
      }
      log("[resolver] 命中 " + hitHost + "（fetch），来源 " + abs);
      return true;
    }
    function follow(url, srcTabId) {
      try {
        const sc = settingsPeek();
        if (sc && sc.resolverFollow === false) return { ok: false, reason: "disabled" };
      } catch (e) {
      }
      let abs = "";
      try {
        abs = new URL(String(url || "")).href;
      } catch (e) {
        return { ok: false, reason: "bad-url" };
      }
      if (!/^https?:/i.test(abs)) return { ok: false, reason: "not-http" };
      const t = now();
      const prev = recent.get(abs);
      if (prev && t - prev < RESOLVER_DEDUPE_MS) return { ok: true, skipped: "recent" };
      recent.set(abs, t);
      recent.forEach(function(ts, k) {
        if (t - ts > RESOLVER_DEDUPE_MS) recent.delete(k);
      });
      const fromHost = parseHost(abs);
      const fromReg = regOf(fromHost);
      if (!fromHost || !fromReg) return { ok: false, reason: "bad-host" };
      const src = srcTabId == null ? null : srcTabId;
      try {
        Promise.resolve(resolveByFetch(abs)).then(function(rawHit) {
          try {
            recordResult(abs, fromHost, fromReg, src, rawHit);
          } catch (e) {
          }
        }).catch(function() {
          log("[resolver] 未命中/超时（fetch 异常）：" + abs);
        });
      } catch (e) {
        return { ok: false, reason: "fetch-failed" };
      }
      return { ok: true, started: true, via: "fetch" };
    }
    function install() {
      try {
        if (webRequest && webRequest.onBeforeRedirect) {
          webRequest.onBeforeRedirect.addListener(function(d) {
            if (!redirectLearnCandidate2) return;
            let c = null;
            try {
              c = redirectLearnCandidate2(d);
            } catch (e) {
              c = null;
            }
            if (!c) return;
            log("[dl-learn] 302 提前学习 " + c.url + " → " + c.redirectUrl);
            try {
              learn(c.url, { from: c.from, via: "before-redirect" });
            } catch (e) {
            }
          }, { urls: ["<all_urls>"] }, []);
        }
      } catch (e) {
      }
    }
    return {
      follow,
      end,
      install,
      isProbe,
      // 测试用
      _probes: probes,
      _recent: recent
    };
  }

  // src/data/intel-vt-tiers.js
  var VT_TOP_NAMES = [
    "BitDefender",
    "Kaspersky",
    "ESET",
    "Fortinet",
    "Sophos",
    "Google Safe Browsing",
    "Dr.Web",
    "Emsisoft",
    "G-Data",
    "VIPRE",
    "Webroot",
    "Quick Heal",
    "Yandex Safebrowsing",
    "AlienVault",
    "Juniper Networks",
    "LevelBlue",
    "EmergingThreats",
    "URLhaus",
    "Phishtank",
    "OpenPhish",
    // 2026-12-27：以下 5 个主流引擎按顶级档计（两家检出即「请提高警惕」）
    "Avast",
    "AVG",
    "Avira",
    "F-Secure",
    "WithSecure"
  ];
  var VT_SECOND_NAMES = [
    "alphaMountain.ai",
    "Cluster25",
    "CRDF",
    "CyRadar",
    "Forcepoint ThreatSeeker",
    "Lionic",
    "Rising",
    "Seclookup",
    "SOCRadar",
    "URLQuery",
    "DNS8",
    "Gridinsoft",
    "Abusix",
    "Acronis",
    "ADMINUSLabs",
    "AILabs (MONITORAPP)",
    "Antiy-AVL",
    "BlockList",
    "Blueliv",
    "Certego",
    "Chong Lua Dao",
    "CINS Army",
    "CTX AI",
    "Cyble",
    "desenmascara.me",
    "ESTsecurity",
    "GreenSnow",
    "Heimdal Security",
    "IPsum",
    "Malwared",
    "MalwarePatrol",
    "Phishing Database",
    "PREBYTES",
    "Quttera",
    "Sangfor",
    "Scantitan",
    "SCUMWARE.org",
    "StopForumSpam",
    "Sucuri SiteCheck",
    "ThreatHive",
    "Viettel Threat Intelligence",
    "ViriBack",
    "VX Vault",
    "ZeroCERT",
    "0xSI_f33d",
    "AlphaSOC",
    "ArcSight Threat Intelligence",
    "AutoShun",
    "Bfore.Ai PreCrime",
    "ChainPatrol",
    "Criminal IP",
    "CSIS Security Group",
    "Cyan",
    "Ermes",
    "Fortra",
    "GCP Abuse Intelligence",
    "GreyNoise",
    "Guardpot",
    "Hunt.io Intelligence",
    "K7AntiVirus",
    "Lumu",
    "MalwareURL",
    "Mimecast",
    "Netcraft",
    "Orcapot",
    "PhishFort",
    "PrecisionSec",
    "SafeToOpen",
    "Sansec eComscan",
    "Snort IP sample list",
    "Synthient",
    "Xcitium Verdict Cloud",
    "ZeroFox",
    // 2026-12-27：补录 4 个二级引擎与 1 个别名（原表未覆盖）：
    //   单独检出只记研判、不触发警示，需 3 家二级或 1 家顶级才升级；
    //   与顶级 / 二级 / 小众已有条目去重后再写入（Sangfor 原已在表内）。
    "Huorong",
    "火绒",
    "Elastic",
    "Cynet",
    "深信服"
  ];
  var VT_NICHE_NAMES = [
    "Bkav",
    "Blueliv",
    "CINS Army",
    "IPsum",
    "Malwared",
    "SCUMWARE.org",
    "StopForumSpam",
    "ViriBack",
    "VX Vault",
    "0xSI_f33d",
    "AutoShun",
    "Guardpot",
    "Orcapot",
    "Snort IP sample list",
    "Synthient"
  ];

  // src/domain/intel-threat/vt-engines.js
  function vtNormEngine(s) {
    return String(s || "").toLowerCase().replace(/[\s._\-()（）]/g, "");
  }
  var TOP_SET = new Set(VT_TOP_NAMES.map(vtNormEngine));
  var SECOND_SET = new Set(VT_SECOND_NAMES.map(vtNormEngine));
  var NICHE_SET = new Set(VT_NICHE_NAMES.map(vtNormEngine));
  var TIER_RANK = { top: 0, second: 1, niche: 2, other: 3 };
  function classifyEngines(lastResults) {
    if (!lastResults || typeof lastResults !== "object") return null;
    const hits = { top: [], second: [], niche: [], other: [] };
    const engines = [];
    const seen = /* @__PURE__ */ new Set();
    Object.keys(lastResults).forEach(function(k) {
      const v = lastResults[k] || {};
      const cat = String(v.category || "").toLowerCase();
      if (cat !== "malicious" && cat !== "suspicious") return;
      const name = String(v.engine_name || k || "").trim();
      if (!name) return;
      const n = vtNormEngine(name);
      if (seen.has(n)) return;
      seen.add(n);
      let tier = "other";
      if (TOP_SET.has(n)) {
        hits.top.push(name);
        tier = "top";
      } else if (NICHE_SET.has(n)) {
        hits.niche.push(name);
        tier = "niche";
      } else if (SECOND_SET.has(n)) {
        hits.second.push(name);
        tier = "second";
      } else hits.other.push(name);
      engines.push({ n: name, t: tier, r: String(v.result || "").trim(), c: cat });
    });
    engines.sort(function(a, b) {
      const d = (TIER_RANK[a.t] || 0) - (TIER_RANK[b.t] || 0);
      return d !== 0 ? d : String(a.n).localeCompare(String(b.n));
    });
    let level = "fp";
    if (hits.top.length >= 2) level = "alert";
    else if (hits.top.length === 1 || hits.second.length >= 3) level = "caution";
    return { level, hits, engines };
  }

  // src/domain/intel-threat/date.js
  function fmtIntelDate(v) {
    const s = String(v || "").trim();
    if (!s) return "";
    const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    const t = Date.parse(s);
    if (isFinite(t)) {
      try {
        return new Date(t).toISOString().slice(0, 10);
      } catch (e) {
      }
    }
    return s.slice(0, 20);
  }

  // src/domain/intel-threat/url-id.js
  function urlIdOf(str, btoaFn) {
    try {
      const bytes = new TextEncoder().encode(String(str));
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoaFn(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch (e) {
      return null;
    }
  }

  // src/entries/background.js
  var API = {
    /* 4.2：下载判定的三个纯策略模型 + 补齐的闸门状态机 */
    createDownloadPolicy,
    createAnalysisGate,
    url: { hostOf, originOfUrl, fileOfUrl, isLowRiskAsset, hasBidiControl, isLureFilename },
    limits: {
      STRONG_MATCH_MS,
      STRONG_RECENT_MS,
      STRONG_MAX,
      GESTURE_FRESH_MS,
      GESTURE_ANALYSIS_MS,
      AUTH_GESTURE_TTL_MS,
      NAV_INTENT_MS,
      GRACE_MS,
      GRACE_MAX,
      GESTURE_KEEP_MS,
      GRANT_KEEP_MS,
      PENDING_KEEP_MS,
      AUTH_PASS_TTL_MS,
      SITE_FIRST_MAX,
      SITE_FIRST_TTL
    },
    /* 5.6：拦截「决策」（纯判决）。动作仍在 background.js —— 这里只给判定，不动手。 */
    GUARD: {
      judgeAutoDownload,
      judgeMainDownload,
      judgeSourceStage,
      AUTO_ACTION,
      MAIN_ACTION
    },
    /* 5.4：标签页域（授权生命周期 / 状态清理） */
    TABS: tabs_exports,
    /* 5.1 / 5.2：消息 Schema 与单一路由器 */
    MSG: {
      INBOUND,
      OUTBOUND,
      ALL,
      BY_TYPE,
      INBOUND_TYPES,
      OUTBOUND_TYPES,
      HANDLERS,
      BY_HANDLER
    },
    createMessageRouter,
    /* 5.12：消息处理组工厂（一组一个文件，彼此零 import） */
    HANDLERS: handlers_exports,
    /* 2026-12-29：自动上报（纯域逻辑 + 后台编排 + 复用反馈端点/密钥） */
    AUTO_REPORT: auto_report_exports,
    /* 2026-12-30：网络级硬拦截编排工厂（规则计算在 domain/net-block，DNR 端口由 background 注入） */
    NET_BLOCK: net_block_exports,
    REPORT_CONFIG: {
      endpointCodes: SERP_REPORT_ENDPOINT_CODES,
      secretCodes: SERP_REPORT_SECRET_CODES
    },
    /* 5.17：后台语言层工厂（storage.sync.uiLang → 通知 / 横幅文案） */
    createBgI18n,
    /* 5.18：威胁情报 provider 域（四源装配 + 纯判定） */
    INTEL_THREAT: intel_threat_exports,
    INTEL_THREAT_PURE: {
      classifyEngines,
      fmtIntelDate,
      urlIdOf,
      vtNormEngine
    },
    /* 5.20：急救工具直链（360 页面解析 + 火绒二分） */
    RESCUE: rescue_exports,
    RESCUE_PURE: {
      parseHrkillVersion,
      parse360Name,
      decode360Budata,
      parseMsertUrl
    },
    /* 5.20：解析器跟随（纯判定 + 编排工厂） */
    RESOLVER: resolver_exports,
    RESOLVER_PURE: { looksLikePayload, isSameSite },
    createDebouncedBroadcast,
    /* 5.3：自动更新域（版本比较 / 名单识别是纯逻辑；其余是 app 编排工厂） */
    AUTO_VERSION: { normTag, cmpVersion },
    // 旧：AUTO_CLOUD_PURE: { extractDomains: extractDomains, sameList: sameList, normalizeCorrectSites: normalizeCorrectSites },
    AUTO_CLOUD_PURE: {
      extractDomains,
      sameList,
      normalizeCorrectSites,
      cloudDateOf,
      cloudVersionOf,
      cloudVersionOlder,
      cloudStoredVersion
    },
    AUTO: autoupdate_exports,
    /* 5.4：闹钟域 + 通知域 */
    ALARMS: alarms_exports,
    NOTIFY: notify_exports,
    /* 5.5：情报源域 + 布隆位图的 IndexedDB 端口 */
    INTEL: intel_exports,
    /* 5.7：拦截动作（只动手，不判该不该拦） */
    DLACT: download_exports,
    /* 5.8：自动学习的下载黑名单（纯计算在 domain，编排在 app） */
    DLBL: dl_learn_exports,
    BRANDPOOL: brand_pool_exports,
    /* 2026-12-27：按 tab 的顶级导航短链（内存 Map；只输出少量跳转元数据） */
    BEHAVIOR_CHAIN: behavior_chain_exports,
    DLBL_PURE: {
      urlsInText,
      urlsFromB64,
      b64Urls,
      looksRedirectEndpoint,
      decodeRedirectTarget,
      redirectLearnCandidate,
      isSharedStorageHost,
      keyFor,
      DL_BL_TTL,
      DL_BL_TTL_SHARED,
      DL_BL_MAX,
      DL_BL_SNIFF_PROMOTE_HITS,
      isHardBlockableEntry,
      pruneBlacklist
    },
    /* 5.9：ICP 备案核验（协议表 + 缓存/限流判定 + 对冲编排） */
    ICP: icp_exports,
    ICP_PURE: {
      ICP_PROVIDERS,
      ICP_TTL_OK,
      ICP_TTL_FAIL,
      ICP_CACHE_MAX,
      isFresh,
      evictionKey,
      admit
    },
    /* 5.9：统计域（纯计算 + 唯一读写出口） */
    STATS: stats_exports,
    STATS_PURE: {
      applyDetected,
      bumpBlocks
    },
    /* 5.10：会话状态域（纯判定 / 状态转移 + storage.session 读写出口） */
    TABSTATE: tabstate_exports,
    TABSTATE_PURE: {
      normalizeState,
      isTainted,
      setDanger,
      markTainted,
      release,
      clearChain,
      dropTab,
      chainTo,
      dropIfHostChanged,
      sourceHostOf
    },
    /* 5.13：返回来源页域（唯一对照表出口 + 关闭编排） */
    TABRETURN: tabreturn_exports,
    /* 5.13：主机名归一（与 download/RDAP/ICP 共用同一份实现） */
    NET_PURE: {
      hostOf,
      stripWww,
      registrableDomain
    },
    /* 5.10：域名年龄（RDAP 解析 + 缓存 / 查询） */
    RDAP: rdap_exports,
    RDAP_PURE: { daysFromRdap },
    /* 5.11：设置域（默认值 + 合并 / 失效判据 + 唯一读出口） */
    SETTINGS: settings_exports,
    SETTINGS_PURE: {
      DEFAULTS,
      mergeSettings,
      applyLists,
      LOCAL_SETTING_KEYS,
      shouldInvalidate
    },
    decryptCloudEnvelope,
    /* 2027-01-01 P1：云端更新载荷验签（载荷自带顶层 sig；缺签名/篡改/公钥不符 → false） */
    verifyCloudPayload: function(obj) {
      try {
        return verifyCloudSig(cloudSigMessage(obj), sigOf(obj), CLOUD_PUBKEY);
      } catch (e) {
        return Promise.resolve(false);
      }
    },
    createIdbStore,
    /* 2027-01-01 P2：二维码本地解码（纯解析 + 编排工厂 + 位图解码；仅右键菜单按需调用） */
    QR_PURE: { parseQrText, cropRect, mergeQrLinks },
    createQrScanner,
    decodeQrBlob: function(blob, cropFn) {
      try {
        return decodeImageBlob(blob, cropFn, function(data, w, h) {
          const r = (0, import_jsQR.default)(data, w, h);
          return r && r.data ? r.data : "";
        });
      } catch (e) {
        return Promise.resolve(null);
      }
    }
  };
  return __toCommonJS(background_exports);
})();
var SF_BG = SFBundleBackground.API;
if (typeof self !== 'undefined') self.SF_BG = SF_BG;
if (typeof window !== 'undefined') window.SF_BG = SF_BG;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_BG;
