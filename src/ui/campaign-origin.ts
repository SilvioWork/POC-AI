let fromCampaign = false;

export function setOpenedFromCampaign(value: boolean) {
  fromCampaign = value;
}

export function openedFromCampaign(): boolean {
  return fromCampaign;
}
