import { describe, expect, it, vi } from 'vitest';
import {
  type CommandTabs,
  MASK_FIELD_COMMAND,
  createCommandHandler,
} from '~/lib/background/commands';

function fakeTabs(active: { id?: number }[] = [{ id: 7 }]): {
  tabs: CommandTabs;
  sendMessage: ReturnType<typeof vi.fn<CommandTabs['sendMessage']>>;
  query: ReturnType<typeof vi.fn<CommandTabs['query']>>;
} {
  const sendMessage = vi.fn<CommandTabs['sendMessage']>(() => Promise.resolve(undefined));
  const query = vi.fn<CommandTabs['query']>(() => Promise.resolve(active));
  return { tabs: { query, sendMessage }, sendMessage, query };
}

describe('createCommandHandler', () => {
  it('tells the tab the shortcut was pressed in to mask its focused field', async () => {
    const { tabs, sendMessage, query } = fakeTabs();
    await createCommandHandler(tabs)(MASK_FIELD_COMMAND, { id: 3 });
    expect(sendMessage).toHaveBeenCalledWith(3, { type: 'ainonim/mask-field' });
    expect(query).not.toHaveBeenCalled();
  });

  it('finds the active tab when Chrome gives none', async () => {
    const { tabs, sendMessage, query } = fakeTabs();
    await createCommandHandler(tabs)(MASK_FIELD_COMMAND);
    expect(query).toHaveBeenCalledWith({ active: true, currentWindow: true });
    expect(sendMessage).toHaveBeenCalledWith(7, { type: 'ainonim/mask-field' });
  });

  it('does nothing without a tab, for another command, or when the query fails', async () => {
    const none = fakeTabs([{}]);
    await createCommandHandler(none.tabs)(MASK_FIELD_COMMAND);
    expect(none.sendMessage).not.toHaveBeenCalled();

    const other = fakeTabs();
    await createCommandHandler(other.tabs)('something-else', { id: 3 });
    expect(other.sendMessage).not.toHaveBeenCalled();

    const failing = fakeTabs();
    failing.query.mockRejectedValue(new Error('no window'));
    await createCommandHandler(failing.tabs)(MASK_FIELD_COMMAND);
    expect(failing.sendMessage).not.toHaveBeenCalled();
  });

  it('accepts a tab without the content script', async () => {
    const { tabs, sendMessage } = fakeTabs();
    sendMessage.mockRejectedValue(new Error('Receiving end does not exist.'));
    await expect(
      createCommandHandler(tabs)(MASK_FIELD_COMMAND, { id: 3 }),
    ).resolves.toBeUndefined();
  });
});
