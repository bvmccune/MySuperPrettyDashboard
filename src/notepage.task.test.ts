jest.mock('react-native', () => ({NativeModules: {DashboardNative: {readFileRange: jest.fn()}}}));
jest.mock('./scanner', () => ({recentModifiedFiles: jest.fn(async () => [])}));

import {NativeModules} from 'react-native';
import {noteStableFileId, taskPageIndex} from './notepage';

const range = NativeModules.DashboardNative.readFileRange as jest.Mock;
const path = '/storage/emulated/0/Note/Synthetic.note';

/** Minimal synthetic X2 metadata fixture, including an obsolete early header.
 * It contains no personal notebook content or copied vendor code. */
function notebook(pageIds: string[], currentId = 'F-current') {
  const chunks: Buffer[] = [Buffer.from('noteSN_FILE_VER_20260016'.padEnd(24, '\0'))];
  let size = 24;
  const append = (chunk: Buffer) => { const offset = size; chunks.push(chunk); size += chunk.length; return offset; };
  const block = (text: string) => {
    const bytes = Buffer.from(text, 'utf8');
    const length = Buffer.alloc(4); length.writeUInt32LE(bytes.length);
    const offset = append(length); append(bytes); return offset;
  };
  block('<FILE_TYPE:NOTE><FILE_ID:F-obsolete>');
  append(Buffer.alloc(9000));
  const header = block('<FILE_TYPE:NOTE><FILE_ID:' + currentId + '>');
  const pages = pageIds.map(id => block('<PAGEID:' + id + '><MAINLAYER:0>'));
  const footer = block('<FILE_FEATURE:' + header + '>' + pages.map((addr, i) => '<PAGE' + (i + 1) + ':' + addr + '>').join(''));
  append(Buffer.from('tail'));
  const pointer = Buffer.alloc(4); pointer.writeUInt32LE(footer); append(pointer);
  const data = Buffer.concat(chunks);
  return {data, header, pages, footer};
}

function load(data: Buffer) {
  range.mockImplementation(async (_path: string, offset: number, count: number) => ({
    success: true, fileSize: data.length, latin1: data.subarray(offset, offset + count).toString('latin1'),
  }));
}

beforeEach(() => range.mockReset());

it('reads FILE_ID from the current footer-selected header beyond the first 8KB', async () => {
  const fixture = notebook(['P-first', 'P-second']);
  load(fixture.data);
  await expect(noteStableFileId(path)).resolves.toBe('F-current');
  expect(fixture.header).toBeGreaterThan(8192);
  expect(range.mock.calls.some(([, offset]) => offset === fixture.header)).toBe(true);
  expect(range.mock.calls.reduce((sum, call) => sum + call[2], 0)).toBeLessThan(1024);
});

it('returns exact zero-based first and later pages', async () => {
  load(notebook(['P-first', 'P-middle', 'P-last']).data);
  await expect(taskPageIndex(path, 'P-first', 0)).resolves.toBe(0);
  await expect(taskPageIndex(path, 'P-last', 2)).resolves.toBe(2);
});

it('finds a reordered page by the current PAGEID rather than a stale hint', async () => {
  load(notebook(['P-other', 'P-origin', 'P-last']).data);
  await expect(taskPageIndex(path, 'P-origin', 2)).resolves.toBe(1);
  await expect(taskPageIndex(path, 'P-absent', 2)).resolves.toBeNull();
});

it('rejects ambiguous page IDs during an identity search', async () => {
  load(notebook(['P-copy', 'P-copy']).data);
  await expect(taskPageIndex(path, 'P-copy', -1)).rejects.toThrow('More than one');
});

it('fails closed for a corrupt footer or missing current-header pointer', async () => {
  const badFooter = notebook(['P-origin']).data;
  badFooter.writeUInt32LE(0, badFooter.length - 4);
  load(badFooter);
  await expect(noteStableFileId(path)).rejects.toThrow('identity');
  await expect(taskPageIndex(path, 'P-origin')).rejects.toThrow('cannot be read');
  const missingHeader = notebook(['P-origin']).data;
  const marker = missingHeader.indexOf('<FILE_FEATURE:');
  missingHeader.write('<FILE_FEATURX:', marker, 'ascii');
  load(missingHeader);
  await expect(noteStableFileId(path)).rejects.toThrow('identity');
});

it('distinguishes an unreadable page block from an absent page ID', async () => {
  const fixture = notebook(['P-origin']);
  fixture.data.writeUInt32LE(fixture.data.length, fixture.pages[0]);
  load(fixture.data);
  await expect(taskPageIndex(path, 'P-origin', 0)).rejects.toThrow('cannot be read');
});

it('rejects incomplete range reads while a notebook is changing', async () => {
  const fixture = notebook(['P-origin']);
  load(fixture.data);
  const normal = range.getMockImplementation()!;
  range.mockImplementation(async (...args: unknown[]) => {
    const result = await normal(...args);
    if (args[1] === fixture.pages[0] + 4) result.latin1 = result.latin1.slice(0, -1);
    return result;
  });
  await expect(taskPageIndex(path, 'P-origin', 0)).rejects.toThrow('cannot be read');
});
