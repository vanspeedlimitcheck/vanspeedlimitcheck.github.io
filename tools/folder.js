// Finds the website's files: in site/ beside this folder or, in a repository, at the top level.
const fs = require('fs'), path = require('path');
const beside = path.join(__dirname, '..', 'site');
module.exports = fs.existsSync(path.join(beside, 'index.html')) || fs.existsSync(path.join(beside, 'js')) ? beside : path.join(__dirname, '..');
