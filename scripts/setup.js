const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = __dirname ? path.resolve(__dirname, '..') : process.cwd();

function run(cmd, cwd) {
  console.log(`\n> ${cmd} (in ${path.relative(root, cwd) || '.'})`);
  execSync(cmd, { cwd, stdio: 'inherit' });
}

function ensureEnv(dir) {
  const envPath = path.join(dir, '.env');
  const examplePath = path.join(dir, '.env.example');
  if (!fs.existsSync(envPath) && fs.existsSync(examplePath)) {
    fs.copyFileSync(examplePath, envPath);
    console.log(`Created ${path.relative(root, envPath)} from .env.example`);
  }
}

run('npm install', path.join(root, 'backend'));
ensureEnv(path.join(root, 'backend'));
run('npm run seed', path.join(root, 'backend'));

run('npm install', path.join(root, 'app'));
ensureEnv(path.join(root, 'app'));

console.log('\nSetup complete! Start backend with `npm run server` and app with `npm run app`.');
