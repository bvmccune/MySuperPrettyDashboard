jest.mock('react-native', () => ({NativeModules: {DashboardNative: {secureLoadTodoToken: jest.fn(async () => 'test-session')}}}));
jest.mock('sn-plugin-lib', () => ({PluginManager: {hasPermission: jest.fn(async () => 1)}}));

import {noteLink, readNativeSupernoteTasks, updateNativeTodo} from './prettyCloud';

const native = {
  appName: 'note', filePath: '/storage/emulated/0/Note/Projects/Example.note',
  fileId: 'F20260101000000Example', pageId: 'P20260101000000Example', page: 3,
};
const encode = (value: unknown) => Buffer.from(JSON.stringify(value), 'utf8').toString('base64');
const expected = {
  name: 'Example.note', path: native.filePath, fileId: native.fileId, pageId: native.pageId, page: 3,
};

it('decodes native firmware Base64 metadata in the observed cloud string and array forms', () => {
  const encoded = encode(native);
  expect(noteLink(encoded)).toEqual(expected);
  expect(noteLink([encoded])).toEqual(expected);
  expect(noteLink(JSON.stringify([encoded]))).toEqual(expected);
  expect(noteLink(encode([native]))).toEqual(expected);
});

it('preserves UTF-8 filenames and accepts the documented relative path variant', () => {
  const filePath = '/Note/Projects/Café 日本語.note';
  expect(noteLink(encode({...native, appName: 'Note', filePath}))).toMatchObject({
    name: 'Café 日本語.note', path: '/storage/emulated/0' + filePath, fileId: native.fileId, pageId: native.pageId,
  });
});

it('rejects malformed, non-notebook and non-string identity metadata', () => {
  for (const value of ['%%%', 'aaaaa', encode({}), encode({...native, appName: 'Document'}),
    encode({...native, fileId: {value: 'F-other'}}), encode({...native, pageId: 123}),
    encode({...native, filePath: 'Note/../Private.note'}), encode({...native, filePath: '/data/Private.note'}),
    encode({...native, filePath: '/Note/Example.pdf'})]) {
    expect(noteLink(value)).toBeUndefined();
  }
  expect(noteLink({name: 'Only a title'})).toBeUndefined();
});

it('carries the decoded origin into tasks and preserves the original encoded links during edits', async () => {
  const links = [encode(native)];
  const task = {taskId: 'synthetic-task', taskListId: 'synthetic-list', title: 'Original', status: 'needsAction', isDeleted: 'N', dueTime: 0, links};
  const respond = (body: unknown) => Promise.resolve({ok: true, status: 200, json: async () => body});
  const fetcher = jest.fn()
    .mockImplementationOnce(() => respond({scheduleTask: [task]}))
    .mockImplementationOnce(() => respond({scheduleTask: [task]}))
    .mockImplementationOnce(() => respond({success: true}))
    .mockImplementationOnce(() => respond({scheduleTask: [{...task, title: 'Edited'}]}));
  (globalThis as any).fetch = fetcher;
  const result = await readNativeSupernoteTasks();
  expect(result.tasks[0].link).toEqual(expected);
  await updateNativeTodo(task.taskId, {title: 'Edited'});
  const update = fetcher.mock.calls[2][1];
  expect(update.method).toBe('PUT');
  expect(JSON.parse(update.body).links).toEqual(links);
});
