import type { Metadata } from 'next';
import { PRIVACY } from '@vibelab/core/legal';
import { LegalDoc } from '@/components/LegalDoc';

export const metadata: Metadata = {
  title: '개인정보 처리방침 — VibeLab',
  description: 'VibeLab 개인정보 처리방침',
};

export default function PrivacyPage() {
  return <LegalDoc doc={PRIVACY} />;
}
