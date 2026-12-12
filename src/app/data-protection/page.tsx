import { titled } from '@/lib/titles';
import { LegalPage } from '@/components/LegalPage';
import { DATA_PROTECTION } from '@/content/legal';

export const generateMetadata = titled('dataProtection');

export default function DataProtectionPage() {
  return <LegalPage doc={DATA_PROTECTION} current="dataProtection" />;
}
