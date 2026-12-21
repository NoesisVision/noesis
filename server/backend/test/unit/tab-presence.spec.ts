import { describe, expect, it } from 'bun:test';
import { TabPresence } from '#backend/adapters/in/ui/events/tab-presence';

describe('TabPresence', () => {
  it('calls it idle only once no tab has been open for the whole wait', async () => {
    let idle = 0;
    const presence = new TabPresence(30, () => {
      idle += 1;
    });
    const closeFirst = presence.opened();
    const closeSecond = presence.opened();
    await Bun.sleep(45);
    closeFirst();
    closeFirst();
    await Bun.sleep(45);
    expect(idle).toBe(0);
    closeSecond();
    await Bun.sleep(45);
    expect(idle).toBe(1);
    presence.stop();
  });

  it('calls it idle when no tab ever opens', async () => {
    let idle = 0;
    const presence = new TabPresence(10, () => {
      idle += 1;
    });
    await Bun.sleep(25);
    expect(idle).toBe(1);
    presence.stop();
  });
});
