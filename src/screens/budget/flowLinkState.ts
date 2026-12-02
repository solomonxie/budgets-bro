export type FlowLinkId = 'where' | 'trends' | 'top';

const IDS: FlowLinkId[] = ['where', 'trends', 'top'];

export function parseOpenLinks(raw: string | null): Set<FlowLinkId> {
  const parts = (raw ?? '').split(',');
  return new Set(IDS.filter((id) => parts.includes(id)));
}

export function serializeOpenLinks(open: Set<FlowLinkId>): string {
  return IDS.filter((id) => open.has(id)).join(',');
}
