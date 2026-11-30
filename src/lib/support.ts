import supportData from '../data/support.json';

/**
 * Donation channels shown on /support. Only real, working payment pages go in
 * src/data/support.json; check-content-data validates the URLs. An empty list
 * renders an honest "not open yet" message instead of a placeholder button.
 */
export interface DonationChannel {
  id: string;
  label: string;
  url: string;
  note?: string;
}

export const DONATION_CHANNELS: DonationChannel[] = supportData.channels as DonationChannel[];
