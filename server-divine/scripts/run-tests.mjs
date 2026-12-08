import { execFileSync } from 'node:child_process';

const tests = ['tests/liuyao.test.ts', 'tests/api.test.ts'];

for (const file of tests) {
  execFileSync(process.execPath, ['--import', 'tsx', '--test', file], {
    stdio: 'inherit',
  });
}
console.log(`\n[server-divine] ${tests.length}/${tests.length} 测试套通过`);
