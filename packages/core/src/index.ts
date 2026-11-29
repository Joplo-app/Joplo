export * from './catalog.ts';
export * from './schema.ts';
export * from './result.ts';
export * from './player.ts';
export * from './focus.ts';
export { FOCUS_IDLE_RUN } from './focus-check.ts';
export * from './compile.ts';
export type { Selection } from './selection.ts';
// validate.ts 仍是 IR v1 版本，待 T-cli 迁移到 IR v2 后再导出。
export * from './validate.ts';
export * from './guide.ts';
export { schemaDiagnostics, whenMessage } from './schema-issues.ts';
export * from './embed.ts';
export * from './features.ts';
export * from './review.ts';
export * from './scope.ts';
export * from './agent-skill.ts';
export * from './pace.ts';
export * from './step-plan.ts';
export * from './entries.ts';
export * from './outline.ts';
export * from './voice.ts';
export * from './content-i18n.ts';
export * from './local-review.ts';

export * from './feature-diff.ts';
export * from './step-identity.ts';
export * from './auto-caption.ts';
export { nodeResourceIds, resolveResourceProps, mediaAt, advanceMedia, mediaResourceIds, pruneMediaAssets } from './media.ts';

export { projectThemes } from './themes.ts';

export * from './playground.ts';
export * from './context.ts';
