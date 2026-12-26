/**
 * 작품 수정 — 소유자만. SubmitForm 을 편집 모드로 재사용.
 */
import type { Metadata } from 'next';
import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getById } from '@vibelab/core/postService';
import { SubmitForm } from '../../../submit/SubmitForm';

export const metadata: Metadata = { title: '작품 수정 — VibeLab', robots: { index: false } };
export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export default async function EditPostPage({ params }: Params) {
  const { id } = await params;
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect(`/login?next=/post/${id}/edit`);

  const post = await getById(db, id);
  if (!post) notFound();
  // 소유자만 수정(서버 1차 가드, RLS 최종)
  if (post.authorId !== user.id) redirect(`/post/${id}`);

  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: 'var(--space-gutter)' }}>
      <Link href={`/post/${id}`} className="auth-back">
        ← 작품으로
      </Link>
      <h1 className="page-heading">작품 수정</h1>
      <SubmitForm
        initial={{
          editId: post.id,
          type: post.type,
          title: post.title,
          tagline: post.tagline,
          link: post.link,
          iosLink: post.iosLink,
          androidLink: post.androidLink,
          tags: post.tags,
          img: post.img,
        }}
      />
    </main>
  );
}
