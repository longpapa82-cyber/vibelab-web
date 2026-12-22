import type { Metadata } from 'next';
import { TERMS } from '@vibelab/core/legal';
import { LegalDoc } from '@/components/LegalDoc';

export const metadata: Metadata = {
  title: '이용약관 — VibeLab',
  description: 'VibeLab 서비스 이용약관',
};

export default function TermsPage() {
  return <LegalDoc doc={TERMS} />;
}
