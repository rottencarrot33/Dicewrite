const fs = require('fs'), path = require('path');
for (const f of require('../core/files.json')) if (f !== 'draw.js') require(path.join(__dirname, '../core', f));
module.exports = globalThis.DW;
