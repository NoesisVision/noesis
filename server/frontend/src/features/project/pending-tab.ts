export interface PendingTab {
  show(url: string): void;
  drop(): void;
}

export function pendingTab(): PendingTab {
  const tab = window.open('', '_blank');
  if (tab !== null) tab.opener = null;
  return {
    show: (url) => {
      if (tab === null) window.location.assign(url);
      else tab.location.href = url;
    },
    drop: () => tab?.close(),
  };
}
