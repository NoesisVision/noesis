import { afterEach, describe, expect, it } from 'bun:test';
import { pendingTab } from '../src/features/project/pending-tab';

interface FakeTab {
  opener: unknown;
  location: { href: string };
  closed: boolean;
  close(): void;
}

const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'window', original);
  else Reflect.deleteProperty(globalThis, 'window');
});

function browser(blocks: boolean) {
  const opened: FakeTab[] = [];
  const here = { assigned: null as string | null };
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      open: () => {
        if (blocks) return null;
        const tab: FakeTab = {
          opener: 'the page',
          location: { href: 'about:blank' },
          closed: false,
          close() {
            tab.closed = true;
          },
        };
        opened.push(tab);
        return tab;
      },
      location: {
        assign: (url: string) => {
          here.assigned = url;
        },
      },
    },
  });
  return { opened, here };
}

describe('a tab opened on the click and filled in later', () => {
  it('is opened at once, cut off from the page, and shown the project when it answers', () => {
    const { opened } = browser(false);
    const tab = pendingTab();
    expect(opened).toHaveLength(1);
    expect(opened[0]?.opener).toBeNull();
    tab.show('http://localhost:4101/');
    expect(opened[0]?.location.href).toBe('http://localhost:4101/');
  });

  it('is closed again when there is nothing to show', () => {
    const { opened } = browser(false);
    pendingTab().drop();
    expect(opened[0]?.closed).toBe(true);
  });

  it('opens the project here when the browser blocks the tab', () => {
    const { here } = browser(true);
    pendingTab().show('http://localhost:4101/');
    expect(here.assigned).toBe('http://localhost:4101/');
  });
});
