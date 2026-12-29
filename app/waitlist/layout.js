import { business } from '../../lib/business.mjs';

export const metadata = {
  title: `Early Access App Waitlist | ${business.name}`,
  description: `Join the official ${business.name} mobile app waitlist to receive your early access download link directly in your inbox.`,
};

export default function WaitlistLayout({ children }) {
  return children;
}
