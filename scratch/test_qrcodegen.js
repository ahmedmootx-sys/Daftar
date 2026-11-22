/*
 * Fast, self-contained pure-JS QR Code generator (Byte mode, Error Correction Level L/M)
 * Outputs SVG or Canvas rendering without any external library.
 */
var qrcodegen = (function() {
  function QrCode(version, errorCorrectionLevel, dataCodewords, msk) {
    this.version = version;
    this.errorCorrectionLevel = errorCorrectionLevel;
    this.size = version * 4 + 17;
    var size = this.size;
    var modules = [];
    var isFunction = [];
    for (var y = 0; y < size; y++) {
      modules.push([]);
      isFunction.push([]);
      for (var x = 0; x < size; x++) {
        modules[y].push(false);
        isFunction[y].push(false);
      }
    }
    this.modules = modules;
    this.isFunction = isFunction;

    // Draw function patterns
    this.drawFunctionPatterns();
    var allCodewords = this.addEccAndInterleave(dataCodewords);
    this.drawCodewords(allCodewords);

    // Apply mask
    if (msk == -1) {
      var minPenalty = 1e9;
      var bestMask = 0;
      for (var mask = 0; mask < 8; mask++) {
        this.applyMask(mask);
        this.drawFormatBits(mask);
        var penalty = this.getPenaltyScore();
        if (penalty < minPenalty) {
          minPenalty = penalty;
          bestMask = mask;
        }
        this.applyMask(mask);
      }
      msk = bestMask;
    }
    this.mask = msk;
    this.applyMask(msk);
    this.drawFormatBits(msk);
    this.isFunction = [];
  }

  QrCode.prototype.getModule = function(x, y) {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) return false;
    return this.modules[y][x];
  };

  QrCode.prototype.setFunctionModule = function(x, y, isDark) {
    this.modules[y][x] = isDark;
    this.isFunction[y][x] = true;
  };

  QrCode.prototype.drawFunctionPatterns = function() {
    var size = this.size;
    // Finder patterns
    this.drawFinderPattern(3, 3);
    this.drawFinderPattern(size - 4, 3);
    this.drawFinderPattern(3, size - 4);

    // Timing patterns
    for (var i = 0; i < size; i++) {
      this.setFunctionModule(6, i, i % 2 == 0);
      this.setFunctionModule(i, 6, i % 2 == 0);
    }

    // Alignment patterns
    var alignPos = QrCode.getAlignmentPatternPositions(this.version);
    var numAlign = alignPos.length;
    for (var i = 0; i < numAlign; i++) {
      for (var j = 0; j < numAlign; j++) {
        if ((i == 0 && j == 0) || (i == 0 && j == numAlign - 1) || (i == numAlign - 1 && j == 0)) continue;
        this.drawAlignmentPattern(alignPos[i], alignPos[j]);
      }
    }

    // Format bits dummy
    this.drawFormatBits(0);
    this.drawVersion();
  };

  QrCode.prototype.drawFinderPattern = function(x, y) {
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        var xx = x + dx, yy = y + dy;
        if (xx >= 0 && xx < this.size && yy >= 0 && yy < this.size) {
          this.setFunctionModule(xx, yy, dist != 2 && dist != 4);
        }
      }
    }
  };

  QrCode.prototype.drawAlignmentPattern = function(x, y) {
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        this.setFunctionModule(x + dx, y + dy, dist != 1);
      }
    }
  };

  QrCode.prototype.drawFormatBits = function(mask) {
    var data = (this.errorCorrectionLevel.formatBits << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;

    for (var i = 0; i <= 5; i++) this.setFunctionModule(8, i, ((bits >>> i) & 1) != 0);
    this.setFunctionModule(8, 7, ((bits >>> 6) & 1) != 0);
    this.setFunctionModule(8, 8, ((bits >>> 7) & 1) != 0);
    this.setFunctionModule(7, 8, ((bits >>> 8) & 1) != 0);
    for (var i = 9; i < 15; i++) this.setFunctionModule(14 - i, 8, ((bits >>> i) & 1) != 0);

    for (var i = 0; i < 8; i++) this.setFunctionModule(this.size - 1 - i, 8, ((bits >>> i) & 1) != 0);
    for (var i = 8; i < 15; i++) this.setFunctionModule(8, this.size - 15 + i, ((bits >>> i) & 1) != 0);
    this.setFunctionModule(8, this.size - 8, true);
  };

  QrCode.prototype.drawVersion = function() {
    if (this.version < 7) return;
    var rem = this.version;
    for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    var bits = (this.version << 12) | rem;
    for (var i = 0; i < 18; i++) {
      var bit = ((bits >>> i) & 1) != 0;
      var a = this.size - 11 + (i % 3);
      var b = Math.floor(i / 3);
      this.setFunctionModule(a, b, bit);
      this.setFunctionModule(b, a, bit);
    }
  };

  QrCode.prototype.drawCodewords = function(data) {
    var bitLen = data.length * 8;
    var bitIndex = 0;
    var size = this.size;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right == 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upwards = ((right + 1) & 2) == 0;
          var y = upwards ? size - 1 - vert : vert;
          if (!this.isFunction[y][x] && bitIndex < bitLen) {
            this.modules[y][x] = ((data[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) != 0;
            bitIndex++;
          }
        }
      }
    }
  };

  QrCode.prototype.applyMask = function(mask) {
    var size = this.size;
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (this.isFunction[y][x]) continue;
        var invert = false;
        switch (mask) {
          case 0: invert = (x + y) % 2 == 0; break;
          case 1: invert = y % 2 == 0; break;
          case 2: invert = x % 3 == 0; break;
          case 3: invert = (x + y) % 3 == 0; break;
          case 4: invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 == 0; break;
          case 5: invert = ((x * y) % 2) + ((x * y) % 3) == 0; break;
          case 6: invert = (((x * y) % 2) + ((x * y) % 3)) % 2 == 0; break;
          case 7: invert = (((x + y) % 2) + ((x * y) % 3)) % 2 == 0; break;
        }
        if (invert) this.modules[y][x] = !this.modules[y][x];
      }
    }
  };

  QrCode.prototype.getPenaltyScore = function() {
    var size = this.size;
    var penalty = 0;
    for (var y = 0; y < size; y++) {
      var runColor = false, runLen = 0;
      for (var x = 0; x < size; x++) {
        if (this.modules[y][x] == runColor) {
          runLen++;
          if (runLen == 5) penalty += 3;
          else if (runLen > 5) penalty++;
        } else {
          runColor = this.modules[y][x];
          runLen = 1;
        }
      }
    }
    for (var x = 0; x < size; x++) {
      var runColor = false, runLen = 0;
      for (var y = 0; y < size; y++) {
        if (this.modules[y][x] == runColor) {
          runLen++;
          if (runLen == 5) penalty += 3;
          else if (runLen > 5) penalty++;
        } else {
          runColor = this.modules[y][x];
          runLen = 1;
        }
      }
    }
    return penalty;
  };

  QrCode.prototype.addEccAndInterleave = function(data) {
    var ver = this.version;
    var ecl = this.errorCorrectionLevel;
    var numBlocks = QrCode.NUM_ERROR_CORRECTION_BLOCKS[ecl.ordinal][ver];
    var blockEccLen = QrCode.ECC_CODEWORDS_PER_BLOCK[ecl.ordinal][ver];
    var rawCodewords = Math.floor(QrCode.getNumRawDataModules(ver) / 8);
    var numShortBlocks = numBlocks - (rawCodewords % numBlocks);
    var shortBlockLen = Math.floor(rawCodewords / numBlocks);

    var blocks = [];
    var rsDiv = QrCode.reedSolomonComputeDivisor(blockEccLen);
    for (var i = 0, k = 0; i < numBlocks; i++) {
      var dat = data.slice(k, k + shortBlockLen - blockEccLen + (i >= numShortBlocks ? 1 : 0));
      k += dat.length;
      var ecc = QrCode.reedSolomonComputeRemainder(dat, rsDiv);
      blocks.push({ data: dat, ecc: ecc });
    }

    var result = [];
    for (var i = 0; i < blocks[0].data.length; i++) {
      for (var j = 0; j < blocks.length; j++) {
        if (i < blocks[j].data.length) result.push(blocks[j].data[i]);
      }
    }
    for (var i = 0; i < blockEccLen; i++) {
      for (var j = 0; j < blocks.length; j++) {
        result.push(blocks[j].ecc[i]);
      }
    }
    return result;
  };

  QrCode.prototype.toSvgString = function(border) {
    if (border === undefined) border = 2;
    var parts = [];
    var size = this.size;
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (this.modules[y][x]) {
          parts.push('M' + (x + border) + ',' + (y + border) + 'h1v1h-1z');
        }
      }
    }
    var fullSize = size + border * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + fullSize + ' ' + fullSize + '" width="100%" height="100%" shape-rendering="crispEdges">'
      + '<rect width="' + fullSize + '" height="' + fullSize + '" fill="#ffffff"/>'
      + '<path d="' + parts.join('') + '" fill="#1e293b"/>'
      + '</svg>';
  };

  QrCode.Ecc = {
    LOW: { ordinal: 0, formatBits: 1 },
    MEDIUM: { ordinal: 1, formatBits: 0 },
    QUARTILE: { ordinal: 2, formatBits: 3 },
    HIGH: { ordinal: 3, formatBits: 2 }
  };

  QrCode.getAlignmentPatternPositions = function(ver) {
    if (ver == 1) return [];
    var num = Math.floor(ver / 7) + 2;
    var step = (ver == 32) ? 26 : Math.ceil((ver * 4 + 4) / (num * 2 - 2)) * 2;
    var result = [6];
    for (var pos = ver * 4 + 10; result.length < num; pos -= step) result.splice(1, 0, pos);
    return result;
  };

  QrCode.getNumRawDataModules = function(ver) {
    var size = ver * 4 + 17;
    var count = size * size - 64 * 3 - (size - 16) * 2 - 225;
    if (ver >= 2) {
      var numAlign = Math.floor(ver / 7) + 2;
      count -= (numAlign * numAlign - 3) * 25 - (numAlign - 2) * 2 * 10;
    }
    if (ver >= 7) count -= 36;
    return count;
  };

  QrCode.reedSolomonComputeDivisor = function(degree) {
    var result = [];
    for (var i = 0; i < degree - 1; i++) result.push(0);
    result.push(1);
    var root = 1;
    for (var i = 0; i < degree; i++) {
      for (var j = 0; j < result.length; j++) {
        result[j] = QrCode.reedSolomonMultiply(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = QrCode.reedSolomonMultiply(root, 0x02);
    }
    return result;
  };

  QrCode.reedSolomonComputeRemainder = function(data, divisor) {
    var result = divisor.map(function() { return 0; });
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ result.shift();
      result.push(0);
      for (var j = 0; j < divisor.length; j++) result[j] ^= QrCode.reedSolomonMultiply(divisor[j], factor);
    }
    return result;
  };

  QrCode.reedSolomonMultiply = function(x, y) {
    if (x >>> 8 != 0 || y >>> 8 != 0) throw "Byte out of range";
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  };

  QrCode.ECC_CODEWORDS_PER_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28]
  ];

  QrCode.NUM_ERROR_CORRECTION_BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49]
  ];

  function encodeText(text, ecl) {
    if (!ecl) ecl = QrCode.Ecc.LOW;
    // UTF-8 bytes
    var unescaped = unescape(encodeURIComponent(text));
    var bytes = [];
    for (var i = 0; i < unescaped.length; i++) bytes.push(unescaped.charCodeAt(i));

    // Find smallest fitting version (1..40)
    for (var version = 1; version <= 40; version++) {
      var numBlocks = QrCode.NUM_ERROR_CORRECTION_BLOCKS[ecl.ordinal][version];
      var blockEccLen = QrCode.ECC_CODEWORDS_PER_BLOCK[ecl.ordinal][version];
      var rawCodewords = Math.floor(QrCode.getNumRawDataModules(version) / 8);
      var capacity = rawCodewords - numBlocks * blockEccLen;
      var headerBits = 4 + (version <= 9 ? 8 : 16);
      if (bytes.length * 8 + headerBits <= capacity * 8) {
        // Build bit stream
        var bitStream = [];
        // Mode indicator for byte mode: 0100
        pushBits(bitStream, 0x4, 4);
        // Character count
        pushBits(bitStream, bytes.length, version <= 9 ? 8 : 16);
        // Data bytes
        for (var b = 0; b < bytes.length; b++) pushBits(bitStream, bytes[b], 8);
        // Terminator
        var termLen = Math.min(4, capacity * 8 - bitStream.length);
        pushBits(bitStream, 0, termLen);
        // Pad to byte
        while (bitStream.length % 8 != 0) bitStream.push(0);
        // Pad bytes
        var padByte = 0xEC;
        while (bitStream.length < capacity * 8) {
          pushBits(bitStream, padByte, 8);
          padByte ^= 0xEC ^ 0x11;
        }

        var codewords = [];
        for (var c = 0; c < bitStream.length; c += 8) {
          var val = 0;
          for (var b = 0; b < 8; b++) val = (val << 1) | bitStream[c + b];
          codewords.push(val);
        }

        return new QrCode(version, ecl, codewords, -1);
      }
    }
    throw "Data too long for QR Code";
  }

  function pushBits(stream, val, len) {
    for (var i = len - 1; i >= 0; i--) stream.push((val >>> i) & 1);
  }

  return { QrCode: QrCode, encodeText: encodeText };
})();

console.log('Testing QR Code generation...');
var qr = qrcodegen.encodeText('DAFTAR_ATT:{"test":123,"arabic":"أحمد صابر"}');
console.log('QR Code generated! Version:', qr.version, 'Size:', qr.size);
var svg = qr.toSvgString();
console.log('SVG Length:', svg.length, 'SVG preview:', svg.slice(0, 100));
