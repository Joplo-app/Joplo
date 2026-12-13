import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { readdir, readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { readCliVersion, skillFiles } from '../../packages/cli/src/skill.ts';

const root = resolve(import.meta.dirname, '../..');

/** 只解析 skills CLI 需要的 frontmatter：首行 ---，键: 值（单行纯量），再一行 ---。 */
function frontmatter(text: string): Record<string, string> {
  const lines = text.split('\n');
  expect(lines[0]).toBe('---');
  const end = lines.indexOf('---', 1);
  expect(end).toBeGreaterThan(1);
  const out: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const m = /^([a-z][a-z-]*): (.+)$/.exec(line);
    expect(m, line).not.toBeNull();
    out[m![1]!] = m![2]!;
  }
  return out;
}

test('skills/ 与生成结果逐字一致，且没有多余的技能目录（不一致时运行 pnpm skills:build）', async () => {
  const files = skillFiles(await readCliVersion(new URL('../../packages/cli/package.json', import.meta.url)));
  expect([...new Set(files.map(f => f.name))]).toEqual(['joplo', 'joplo-feedback']);
  for (const file of files) {
    const current = await readFile(join(root, 'skills', file.path)).catch(() => null);
    expect(current?.toString('utf8'), `skills/${file.path} is out of date; run pnpm skills:build`).toBe(file.content.toString('utf8'));
  }
  const dirs = (await readdir(join(root, 'skills'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort();
  expect(dirs).toEqual([...new Set(files.map(f => f.name))].sort());
});

test.each(skillFiles('9.9.9').filter(f=>f.path.endsWith('/SKILL.md')).map(f => [f.name, f] as const))('%s 的 frontmatter 合法：name 小写加连字符且与目录同名，description 非空、单行、不超过 1024 字符', (name, file) => {
  const text = file.content.toString('utf8');
  const fm = frontmatter(text);
  expect(Object.keys(fm).sort()).toEqual(['description', 'name']);
  expect(fm.name).toBe(name);
  expect(fm.name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  expect(fm.name!.length).toBeLessThanOrEqual(64);
  expect(file.path).toBe(`${fm.name}/SKILL.md`);
  expect(fm.description!.trim().length).toBeGreaterThan(0);
  expect(fm.description!.length).toBeLessThanOrEqual(1024);
  // YAML 纯量：不能含“: ”或“ #”，不能以引号或 YAML 指示符开头，否则需要引号
  expect(fm.description).not.toMatch(/: | #|^[-?:,[\]{}#&*!|>'"%@`]/);
  expect(text).toMatch(/\n<!-- joplo-skill 9\.9\.9 sha256:[a-f0-9]{64} -->\n$/);
});

test('joplo 的 description 覆盖中英文触发词，可在没有 joplo.config.ts 的仓库触发；正文先讲心智模型', () => {
  const [joplo, feedback] = skillFiles('1.0.0').map(f => f.content.toString('utf8'));
  const fm = frontmatter(joplo!);
  for (const word of ['prototype', 'interactive', 'clickable demo', 'A/B', 'product, design, or review', '功能原型', '可交互演示', '方案对比', '评审', 'without joplo.config.ts']) expect(fm.description, word).toContain(word);
  expect(fm.description!.split(/[.;]\s/).length, 'one sentence').toBe(1);
  const body = joplo!.slice(joplo!.indexOf('---', 3) + 4);
  expect(body.split('\n')[2]).toContain('player for pre-declared scenarios, not a free-form app prototype');
  for (const step of ['npx joplo@latest init', 'npm install', 'npx joplo skill authoring', 'happy path and one error-and-recovery', 'npx joplo check', 'npx joplo dev', 'npx joplo share']) expect(body, step).toContain(step);
  // Step order inside the Workflow section (Quick start above it shows the same commands in brief).
  const workflow = body.slice(body.indexOf('## Workflow'));
  const order = ['npx joplo@latest init', 'npx joplo skill authoring', 'error-and-recovery', 'npx joplo check', 'Extend to every option', 'board URL', 'npx joplo share'].map(s => workflow.indexOf(s));
  expect(order.every(i => i >= 0)).toBe(true);
  expect(order).toEqual([...order].sort((a, b) => a - b));
  const pitfalls = body.split('\n').filter(l => l.startsWith('- ') && l.includes('See npx joplo skill '));
  // 常见坑不设上限（用户 2026-11-08：省 token 反而会让 Agent 犯错），只要求至少覆盖这几类
  expect(pitfalls.length).toBeGreaterThanOrEqual(5);
  expect(body).toContain('npx joplo skill <topic>');
  const ffm = frontmatter(feedback!);
  for (const word of ['review', '评审']) expect(ffm.description).toContain(word);
  for (const s of ['npx joplo feedback --format json', 'pick', 'confirm_rule', "origin: 'user', status: 'confirmed'", 'reject_rule', "status: 'conflict' and ask the user", 'answer', 'delete the question', 'npx joplo check', 'npx joplo share --private --review', 'npx joplo feedback --applied', '--ref']) expect(feedback, s).toContain(s);
});


test('skills:build only manages skills/: stale engine files fail check and regeneration repairs them', async () => {
 const dir=await mkdtemp(join(tmpdir(),'joplo-skills-'));
 const run=(...args:string[])=>spawnSync(process.execPath,['--import','tsx',join(root,'scripts/build-skills.ts'),'--root',dir,...args],{cwd:root,encoding:'utf8'});
 try {
  await mkdir(join(dir,'packages/cli'),{recursive:true});
  await writeFile(join(dir,'packages/cli/package.json'),' {"version":"9.9.9"}');
  expect(run().status).toBe(0);
  expect((await readdir(dir)).sort()).toEqual(['packages','skills']);
  expect(run('--check').status).toBe(0);
  const file=join(dir,'skills/joplo/SKILL.md');
  await writeFile(file,'stale');
  const check=run('--check'); expect(check.status).toBe(1); expect(check.stderr).toContain('skills/joplo/SKILL.md');
  expect(await readFile(file,'utf8')).toBe('stale');
  expect(run().status).toBe(0); expect(run('--check').status).toBe(0);
  expect((await readdir(dir)).sort()).toEqual(['packages','skills']);
 } finally { await rm(dir,{recursive:true,force:true}); }
});

test('installed UI recipes work as-is in a clean project, without a template or a shared stage helper', async () => {
  const { installFixturePlugins } = await import('./fixtures.ts');
  const dir = await mkdtemp(join(tmpdir(), 'joplo-recipes-'));
  const run = (...args: string[]) => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', join(root, 'packages/cli/src/bin.ts'), ...args], {
      cwd: root, encoding: 'utf8', env: { ...process.env, JOPLO_HOME: join(dir, '.test-home') },
    });
    expect(result.status, result.stderr + result.stdout).toBe(0);
    return result.stdout;
  };
  try {
    installFixturePlugins(dir);
    await mkdir(join(dir, 'works'));
    await writeFile(join(dir, 'package.json'), '{"type":"module"}');
    await writeFile(join(dir, 'joplo.config.ts'), `
      import { config } from '@joplo-app/kit';
      import ui from '@joplo-app/plugin-ui';
      export default config({ name: 'Workshop', plugins: [ui] });
    `);
    run('skill', 'install', dir, '--agents-md');
    const installed = (path: string) => readFile(join(dir, '.claude/skills', path), 'utf8');
    const instructions = await readFile(join(dir, 'AGENTS.md'), 'utf8');
    expect(instructions).toContain('joplo skill authoring --sections');
    const entry = await installed('joplo/SKILL.md');
    expect(entry).toContain('joplo skill authoring --section "Minimal standalone"');
    expect(entry).toContain('joplo skill install');
    expect(entry).toContain('--local --follow --json');
    const index = await installed('joplo-plugins/SKILL.md');
    for (const [topic, file] of [['decision', 'retry'], ['changes', 'stock']] as const) {
      const guide = `joplo-plugin-ui/topics/${topic}.md`;
      expect(index).toContain(`[ui/${topic}](../${guide})`);
      const code = /\x60{3}tsx\n([\s\S]*?)\n\x60{3}/.exec(await installed(guide))?.[1];
      expect(code).toContain('export default work(');
      await writeFile(join(dir, 'works', file + '.tsx'), code!);
    }
    expect(run('check', dir)).toContain('0 error, 0 warning');
    expect(run('skill', 'install', dir, '--agents-md')).toContain('Already up to date');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);
