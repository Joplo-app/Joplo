import { replay } from '@joplo-app/core';
import { $, callout, flow, highlight, shot, spotlight } from '@joplo-app/kit';
import { Fragment } from '@joplo-app/kit/node';
import { describe, expect, it } from 'vitest';
import { Arrow, Board, Box, Compare, DataCard, DataTable, Image, Table } from '../src/plugin.ts';
import { build, h, scenario } from './fixture.ts';

const errors = (tree: ReturnType<typeof h>) => build(tree).diagnostics.filter(d => d.severity === 'error').map(d => d.code);
const warnings = (tree: ReturnType<typeof h>) => build(tree).diagnostics.filter(d => d.severity === 'warning').map(d => d.code);

describe('Compare validation', () => {
  const side = (value: string) => h(Compare.Side, { value, label: value });
  const compare = (...children: unknown[]) => h(Compare, { id: 'policy', unmodeled: true }, ...children);
  it('accepts fragments and arrays as direct children', () => {
    expect(errors(compare(h(Fragment, {}, [side('a'), side('b')])))).toEqual([]);
  });
  it('rejects orphan, non-side and missing sides', () => {
    expect(errors(side('a'))).toContain('PLUGIN_PARENT');
    expect(errors(compare(h(Box), side('a')))).toContain('COMPARE_CHILD');
    expect(errors(compare(side('a')))).toContain('COMPARE_SIDES');
  });
  it('rejects repeated or empty values and an unknown initial value or mode', () => {
    expect(errors(compare(side('a'), side('a')))).toContain('COMPARE_DUPLICATE_VALUE');
    expect(errors(compare(side('a'), side(' ')))).toContain('COMPARE_VALUE');
    expect(errors(h(Compare, { id: 'c', mode: 'grid', defaultValue: 'c' }, side('a'), side('b')))).toEqual(expect.arrayContaining(['COMPARE_MODE', 'COMPARE_SELECTION']));
  });
  it('limits select to directly owned choices across nested comparisons', () => {
    const tree = compare(h(Compare.Side, { value: 'a' }, h(Compare, { id: 'nested', unmodeled: true }, side('inner'), side('outer'))), side('b'));
    const invalid = build(tree, flow('Show', { start: '/' }).select('policy', 'inner'));
    expect(replay(invalid.project!, scenario).diagnostics).toMatchObject([{ code: 'UNKNOWN_CHOICE' }]);
  });
});

describe('Image.Region validation and focus', () => {
  const region = (rect: unknown) => h(Image.Region, { id: 'quota', rect, label: 'Quota' });
  it.each([[], [1, 2, 3], [0, 0, 0, 1], [0, 0, 1, -1], [-0.1, 0, 0.1, 1], [0, -0.1, 1, 1], [0.9, 0, 0.2, 1], [0, 0.9, 1, 0.2], [0, 0, '1', 1]].map(rect => ({rect})))('rejects $rect', ({rect}) => {
    expect(errors(h(Image, {}, region(rect)))).toContain('IMAGE_REGION_RECT');
  });
  it('requires a parent image and explicit id', () => {
    expect(errors(region([0, 0, 1, 1]))).toContain('PLUGIN_PARENT');
    expect(errors(h(Image, {}, h(Image.Region, { rect: [0, 0, 1, 1] })))).toContain('MISSING_ID');
  });
  it('accepts fill and the four ordinary focus effects on the same region', () => {
    const tree = h(Image, { fit: 'fill', src: 'data:image/svg+xml,<svg/>' }, region([0, 0, 1, 1]));
    const playback = flow('Show', { start: '/' }).system('Quota', shot('quota'), callout('quota', 'Available')).system('Highlight', highlight('quota')).system('Focus', spotlight('quota'));
    expect(build(tree, playback).diagnostics.filter(d => d.severity === 'error')).toEqual([]);
  });
});

it('keeps self-loop references on the same board', () => {
  expect(errors(h(Board, {}, h(Box, { id: 'job' }), h(Arrow, { from: 'job', to: 'job' })))).toEqual([]);
  expect(errors(h(Board, {}, h(Arrow, { from: 'absent', to: 'absent' })))).toContain('ARROW_TARGET_UNKNOWN');
});

describe('UI data component empty-data diagnostics', () => {
  it('warns on wrong rows prop or missing columns/value for DataTable, Table, and DataCard', () => {
    expect(warnings(h(DataTable, { rows: [{ id: 1 }], columns: [{ accessor: 'id', title: 'ID' }] }))).toContain('UI_DATA_MISSING');
    expect(warnings(h(DataTable, { records: [{ id: 1 }] }))).toContain('UI_DATA_MISSING');
    expect(warnings(h(DataTable, { records: 'not-array', columns: [] }))).toEqual(expect.arrayContaining(['UI_DATA_SHAPE']));
    expect(warnings(h(Table, { rows: [['a']] }))).toContain('UI_DATA_MISSING');
    expect(warnings(h(Table, { data: { rows: [['a']] } }))).toContain('UI_DATA_SHAPE');
    expect(warnings(h(Table, {}))).toContain('UI_DATA_MISSING');
    expect(warnings(h(DataCard, { rows: [{ label: 'x' }] }))).toContain('UI_DATA_MISSING');
    expect(warnings(h(DataCard, { value: ['not-an-object'] }))).toContain('UI_DATA_SHAPE');
  });

  it('allows valid records, empty arrays, fetching state, legacy DataTable data, Table children, and state bindings', () => {
    expect(warnings(h(DataTable, { records: [], columns: [{ accessor: 'id', title: 'ID' }] }))).toEqual([]);
    expect(warnings(h(DataTable, { data: [{ id: 1 }], columns: [{ accessor: 'id', title: 'ID' }] }))).toEqual([]);
    expect(warnings(h(DataTable, { fetching: true, columns: [{ accessor: 'id', title: 'ID' }] }))).toEqual([]);
    expect(warnings(h(DataTable, { records: $.data.items, columns: [{ accessor: 'id', title: 'ID' }] }))).toEqual([]);
    expect(warnings(h(Table, { data: { head: ['A'], body: [['1']] } }))).toEqual([]);
    expect(warnings(h(Table, { data: $.data.table }))).toEqual([]);
    expect(warnings(h(Table, {}, h(Table.Tbody, {}, h(Table.Tr, {}, h(Table.Td, {}, 'ok')))))).toEqual([]);
    expect(warnings(h(DataCard, { title: 'Order', value: { status: 'paid' } }))).toEqual([]);
    expect(warnings(h(DataCard, { title: 'Order', value: $.data.order }))).toEqual([]);
  });
});
