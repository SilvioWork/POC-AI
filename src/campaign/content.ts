export const CAMPAIGN_CONTENT_VERSION = '1.0.0';

export const CAMPAIGN_NODES = [
  {
    id: 'dunes-arc',
    label: 'El arco',
    mapLabel: 'Dunas de Ámbar',
    wind: 0,
    objective: 'Infligir daño con el mortero al menos una vez. Cuenta al terminar, aunque se pierda el duelo.',
    rewardDecalId: 'dune-veteran',
  },
  {
    id: 'dunes-reckoning',
    label: 'Viento de vuelta',
    mapLabel: 'Dunas de Ámbar',
    wind: -6,
    objective: 'Ganar el duelo. Un empate no basta.',
    rewardDecalId: null,
  },
] as const;

export type CampaignNodeId = (typeof CAMPAIGN_NODES)[number]['id'];
export const CAMPAIGN_NODE_IDS: readonly CampaignNodeId[] = CAMPAIGN_NODES.map((node) => node.id);

export function campaignNode(id: CampaignNodeId) {
  const node = CAMPAIGN_NODES.find((item) => item.id === id);
  if (!node) throw new Error(`Nodo de campaña desconocido: ${id}`);
  return node;
}

export function isCampaignNodeId(value: string): value is CampaignNodeId {
  return CAMPAIGN_NODE_IDS.some((id) => id === value);
}
