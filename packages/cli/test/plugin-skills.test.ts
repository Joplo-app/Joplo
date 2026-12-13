import { afterEach, expect, test } from 'vitest';
import { mkdtemp, mkdir, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { installSkill, managedSkillFile, PLUGIN_SKILL_MANIFEST } from '../src/skill.ts';
import { runCli } from '../src/cli.ts';
const dirs:string[]=[];
afterEach(async()=>{await Promise.all(dirs.splice(0).map(d=>rm(d,{recursive:true,force:true})));});
async function temp(){const d=await mkdtemp(join(tmpdir(),'joplo-plugin-skills-'));dirs.push(d);await writeFile(join(d,'package.json'),'{"type":"module"}');return d;}
const base={kind:'plugin',apiVersion:2,id:'test',title:'Test provider',version:'1.0',packageName:'joplo-plugin-test',components:{},skill:'Read this entry before authoring.',skillTopics:{recipe:{description:'A recipe',body:'# Recipe\nUse the project contract.'}}};
async function config(root:string,plugins:unknown[]){await writeFile(join(root,'joplo.config.ts'),`export default ${JSON.stringify({plugins})};\n`);}
const file=(root:string,path:string)=>join(root,'.claude/skills',path);
async function read(...args:string[]) {
 let output='';
 const code=await runCli(['skill',...args],{stdout:s=>{output+=s;},stderr:s=>{output+=s;},loadServer:async()=>{throw Error('guide reads must not load server');}});
 return {code,output};
}
test('installed plugin skill names route entries and topics, including engine-name collisions',async()=>{
 const root=await temp();await config(root,[base,{...base,id:'check',skill:'Plugin check entry.'},{...base,id:'joplo-plugin-direct',skill:'Existing prefixed plugin id.'}]);
 const cwd=process.cwd();process.chdir(root);
 try {
  expect(await read('joplo-plugin-test')).toEqual(await read('test'));
  expect(await read('joplo-plugin-test/recipe')).toEqual(await read('test/recipe'));
  expect(await read('joplo-plugin-check')).toEqual(await read('plugin:check'));
  expect((await read('check')).output).not.toContain('Plugin check entry.');
  expect((await read('joplo-plugin-direct')).output).toContain('Existing prefixed plugin id.');
  expect(await read('joplo-plugin-joplo-plugin-direct')).toEqual(await read('plugin:joplo-plugin-direct'));
  const disabled=await read('joplo-plugin-missing');
  expect(disabled.code).toBe(2);expect(disabled.output).toContain('not enabled in config.plugins');expect(disabled.output).not.toContain('Did you mean plugins');
  const missing=await read('joplo-plugin-test/missing');
  expect(missing.code).toBe(2);expect(missing.output).toContain('Available: recipe');
 } finally {process.chdir(cwd);}
});
test('plugin headings come from entries and topics, ignoring nested example fences and stopping at a new H1',async()=>{
 const root=await temp();
 const body=[
  '# Recipe','## Setup','````md','### Fake','```','## Still inside','~~~','## Still hidden','`````',
  '   ~~~text','## Hidden','~~~ trailing info','## More code','   ~~~',
  '    ## Indented code','### Nested ###','#### Deep','##### Deeper','###### Deepest','text',
  '## Setup again','end','# Appendix','appendix text',
 ].join('\r\n');
 await config(root,[{...base,skill:'## Intro\n### Repeated\n## Another\n### Repeated',skillTopics:{recipe:{...base.skillTopics.recipe,body}}}]);
 const cwd=process.cwd();process.chdir(root);
 try {
  expect(await read('plugin:test','--sections')).toEqual({code:0,output:'## Intro\n### Repeated\n## Another\n### Repeated\n'});
  expect(await read('test','--section','Repeated')).toMatchObject({code:2,output:expect.stringMatching(/Ambiguous.*test --sections/)});
  expect(await read('joplo-plugin-test/recipe','--sections')).toEqual({code:0,output:'## Setup\n### Nested\n#### Deep\n##### Deeper\n###### Deepest\n## Setup again\n'});
  expect(await read('test/recipe','--section','SETUP')).toEqual({code:0,output:body.slice(body.indexOf('## Setup'),body.indexOf('## Setup again')).replaceAll('\r\n','\n')});
  expect(await read('plugin:test/recipe','--section','setup a')).toEqual({code:0,output:'## Setup again\nend\n'});
  expect(await read('test/recipe','--section','deepest')).toEqual({code:0,output:'###### Deepest\ntext\n'});
 } finally {process.chdir(cwd);}
});
test('short plugin guides suggest the full topic and inherited property names are never guides', async()=>{
 const root=await temp();await config(root,[{...base,id:'ui'}]);
 const cwd=process.cwd();process.chdir(root);
 try {
  expect(await read('ui/recipe','--sections')).toMatchObject({code:2,output:expect.stringMatching(/^USAGE .*full guide.*npx joplo skill ui\/recipe/)});
  expect(await read('ui/constructor')).toMatchObject({code:2,output:expect.stringMatching(/^USAGE .*Available: recipe/)});
 } finally {process.chdir(cwd);}
});
test('plugin routing explains the project directory and preserves config errors and engine spelling suggestions',async()=>{
 const root=await temp();
 const cwd=process.cwd();process.chdir(root);
 try {
  const outside=await read('ui/decision','--sections');
  expect(outside.code).toBe(2);
  expect(outside.output).toMatch(/^USAGE .*config\.plugins.*project directory.*joplo\.config\.ts/);
  expect(outside.output).not.toContain('Did you mean');
  await writeFile(join(root,'joplo.config.ts'),"import p from 'uninstalled-author-package';export default {plugins:[p]}");
  const missing=await read('ui/decision');
  expect(missing).toMatchObject({code:2,output:expect.stringMatching(/^USAGE .*uninstalled-author-package.*Install project dependencies.*config\.plugins/)});
  expect((await read('authring')).output).toMatch(/Did you mean authoring.*uninstalled-author-package/);
  expect((await read('authoring','--sections')).code).toBe(0);
  await config(root,[base,base]);
  const invalid=await read('test/recipe','--section','Setup');
  expect(invalid).toMatchObject({code:2,output:expect.stringMatching(/^USAGE .*duplicate plugin ids.*Fix config\.plugins/)});
  expect(invalid.output).not.toContain('Install project dependencies');
  expect((await read()).output).toContain('duplicate plugin ids');
 } finally {process.chdir(cwd);}
});
test('config.plugins drives installed entries, topics and index; adding/removing synchronizes only owned files',async()=>{
 const root=await temp();await config(root,[base]);
 const first=await installSkill(root,'1.0');expect(first.code).toBe(0);
 expect(await readFile(file(root,'joplo-plugins/SKILL.md'),'utf8')).toContain('test/recipe');
 expect(await readFile(file(root,'joplo-plugin-test/topics/recipe.md'),'utf8')).toContain('# Recipe');
 await mkdir(file(root,'personal'),{recursive:true});await writeFile(file(root,'personal/SKILL.md'),'mine');
 await config(root,[base,{...base,id:'other',skillTopics:{}}]);
 expect((await installSkill(root,'1.0')).written).toContain('.claude/skills/joplo-plugin-other/SKILL.md');
 await config(root,[]);
 const diff=await installSkill(root,'1.0',{diff:true});expect(diff.output).toContain('+++ /dev/null');
 expect(await readFile(file(root,'joplo-plugin-test/topics/recipe.md'),'utf8')).toContain('# Recipe');
 const removed=await installSkill(root,'1.0');expect(removed.removed).toContain('.claude/skills/joplo-plugin-test/topics/recipe.md');
 await expect(stat(file(root,'joplo-plugin-test/SKILL.md'))).rejects.toMatchObject({code:'ENOENT'});
 expect(await readFile(file(root,'personal/SKILL.md'),'utf8')).toBe('mine');
 expect(JSON.parse(await readFile(file(root,PLUGIN_SKILL_MANIFEST),'utf8')).files).toEqual([]);
});
test('modified plugin topic blocks the whole update/removal; diff is read-only, force is explicit',async()=>{
 const root=await temp();await config(root,[base]);await installSkill(root,'1.0');
 const path=file(root,'joplo-plugin-test/topics/recipe.md');await writeFile(path,'My edited recipe');
 const engineBefore=await readFile(file(root,'joplo/SKILL.md'));
 await config(root,[]);const blocked=await installSkill(root,'2.0');
 expect(blocked.code).toBe(1);expect(blocked.written).toEqual([]);expect(blocked.removed).toEqual([]);
 expect(await readFile(file(root,'joplo/SKILL.md'))).toEqual(engineBefore);
 expect((await installSkill(root,'2.0',{diff:true})).output).toContain('-My edited recipe');
 expect(await readFile(path,'utf8')).toBe('My edited recipe');
 expect((await installSkill(root,'2.0',{force:true})).code).toBe(0);
 await expect(stat(path)).rejects.toMatchObject({code:'ENOENT'});
});
test('missing dependency and corrupt manifest preserve installed skills; outside project installs only engine',async()=>{
 const root=await temp();const initial=await installSkill(root,'1.0');expect(initial.output).toContain('engine skills only');
 await writeFile(join(root,'joplo.config.ts'),"import p from 'uninstalled-author-package';export default {plugins:[p]}");
 await expect(installSkill(root,'2.0')).rejects.toThrow('No skills were changed');
 const before=await readFile(file(root,'joplo/SKILL.md'));expect(before.toString()).toContain('joplo-skill 1.0');
 await config(root,[base]);await writeFile(file(root,PLUGIN_SKILL_MANIFEST),JSON.stringify({format:1,files:['../../outside']}));
 await expect(installSkill(root,'2.0')).rejects.toThrow('manifest paths');
 expect(await readFile(file(root,'joplo/SKILL.md'))).toEqual(before);
});
test('template guides before dependencies use the same modification protection',async()=>{
 const root=await temp();const guide=managedSkillFile('joplo-plugin-test','joplo-plugin-test/SKILL.md','# Template plugin','1.0');
 await installSkill(root,'1.0',{engineOnly:true,templateSkills:[guide],agentsMd:true});
 const p=file(root,guide.path);await writeFile(p,'edited');
 const result=await installSkill(root,'2.0',{engineOnly:true,templateSkills:[guide],agentsMd:true});
 expect(result.code).toBe(1);expect(await readFile(p,'utf8')).toBe('edited');
});

test('malformed or duplicate config.plugins never silently removes installed plugin skills',async()=>{
 const root=await temp();await config(root,[base]);await installSkill(root,'1.0');
 const path=file(root,'joplo-plugin-test/SKILL.md'),before=await readFile(path);
 for(const plugins of [[{...base,apiVersion:1}],[base,base],['invalid']]){
  await config(root,plugins);await expect(installSkill(root,'1.0')).rejects.toThrow(/Invalid joplo\.config\.ts: config\.plugins.*No skills were changed/);
  expect(await readFile(path)).toEqual(before);
 }
});

test('config.plugins entry that is an uncalled factory names the index and suggests calling it (#60)',async()=>{
 const root=await temp();
 await writeFile(join(root,'joplo.config.ts'),`const ok=${JSON.stringify(base)};\nexport function alda(scores){return {...ok,id:'alda'};}\nexport default {plugins:[ok,alda]};\n`);
 const installation=installSkill(root,'1.0');
 await expect(installation).rejects.toThrow('config.plugins[1] is a function (alda)');
 await expect(installation).rejects.toThrow('plugins: [alda(…)]');
 await expect(installation).rejects.not.toThrow('Install this project');
 const cwd=process.cwd();process.chdir(root);
 try {
  const guide=await read('alda/recipe');
  expect(guide.code).toBe(2);
  expect(guide.output).toContain('config.plugins[1] is a function (alda)');
  expect(guide.output).toContain('plugins: [alda(…)]');
  expect(guide.output).not.toContain('Install project dependencies');
 } finally {process.chdir(cwd);}
});

test('joplo-plugins/SKILL.md synthesizes role palette, active cross-plugin combos and optional companions',async()=>{
 const root=await temp();
 const alpha={...base,id:'alpha',title:'Alpha visuals',bestFor:'Spatial stages and metrics',pairsWith:[{with:'beta',packageName:'joplo-plugin-beta',how:'Place beta topologies inside alpha stages.'},{with:'gamma',packageName:'joplo-plugin-gamma',how:'Pair alpha stages with gamma charts.'}],components:{World:{role:'stage',doc:'spatial canvas'},Kpi:{role:'metric',doc:'kpi card'},div:{role:'layout',intrinsic:'div',doc:'html div'}}};
 const beta={...base,id:'beta',title:'Beta graphs',bestFor:'Architecture boards',pairsWith:[{with:'alpha',packageName:'joplo-plugin-alpha',how:'Host beta zones inside alpha.'}],components:{Node:{role:'topology',doc:'service node'}}};
 await config(root,[alpha,beta]);
 expect((await installSkill(root,'1.0')).code).toBe(0);
 const index=await readFile(file(root,'joplo-plugins/SKILL.md'),'utf8');
 expect(index).toContain('## Visual palette by expression intent (enabled plugins)');
 expect(index).toContain('- **stage**');
 expect(index).toContain('`alpha:World`');
 expect(index).toContain('`beta:Node`');
 expect(index).toContain('- **html fallbacks**: `alpha:div`');
 expect(index).toContain('## How your enabled plugins compose');
 expect(index).toContain('- **alpha + beta**: Place beta topologies inside alpha stages.');
 expect(index).toContain('## Optional companion plugins (not enabled yet)');
 expect(index).toContain('- **gamma** (`joplo-plugin-gamma`): Pair alpha stages with gamma charts.');
 expect(index).toContain('Spatial stages and metrics');
});
