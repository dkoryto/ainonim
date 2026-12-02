// fakeBrowser does not implement chrome.permissions or scripting.executeScript: a stub with the
// granted origins in a set, Chrome's answer to the next request, and its permission events.
import { type Mock, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

type Listener = () => void;
type OriginsCall = (permissions: { origins?: string[] }) => Promise<boolean>;

export interface PermissionsStub {
  granted: Set<string>;
  /** What the next permissions.request answers; on `true` its origins are granted. */
  answer: boolean;
  request: Mock<OriginsCall>;
  remove: Mock<OriginsCall>;
  executeScript: Mock<(injection: unknown) => Promise<unknown[]>>;
  /** Grant `origins` from elsewhere and fire onAdded, as Chrome does. */
  grant: (...origins: string[]) => void;
}

export function stubPermissions(granted: string[] = []): PermissionsStub {
  const added: Listener[] = [];
  const removed: Listener[] = [];
  const stub: PermissionsStub = {
    granted: new Set(granted),
    answer: true,
    request: vi.fn<OriginsCall>(),
    remove: vi.fn<OriginsCall>(),
    executeScript: vi.fn(() => Promise.resolve([] as unknown[])),
    grant: (...origins) => {
      for (const origin of origins) stub.granted.add(origin);
      for (const listener of added) listener();
    },
  };
  const permissions = fakeBrowser.permissions;
  const contains: OriginsCall = ({ origins = [] }) =>
    Promise.resolve(origins.every((origin) => stub.granted.has(origin)));
  stub.request.mockImplementation(({ origins = [] }) => {
    if (stub.answer) stub.grant(...origins);
    return Promise.resolve(stub.answer);
  });
  stub.remove.mockImplementation(({ origins = [] }) => {
    for (const origin of origins) stub.granted.delete(origin);
    for (const listener of removed) listener();
    return Promise.resolve(true);
  });
  // Assigned rather than spied on: the APIs' callback overloads make a promise-returning
  // implementation look misused to the type checker. Each test assigns them afresh.
  Object.assign(permissions, {
    contains: vi.fn(contains),
    request: stub.request,
    remove: stub.remove,
  });
  vi.spyOn(permissions.onAdded, 'addListener').mockImplementation((listener) => {
    added.push(listener as Listener);
  });
  vi.spyOn(permissions.onRemoved, 'addListener').mockImplementation((listener) => {
    removed.push(listener as Listener);
  });
  Object.assign(fakeBrowser.scripting, { executeScript: stub.executeScript });
  return stub;
}
