'use client';

/**
 * 작품 등록/수정 폼 — Canvas 리사이즈 → 업로드 → create/updatePost. 로그인 필수.
 * editId 있으면 수정 모드(초기값 채움, updatePostAction).
 */
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { PostInput } from '@vibelab/core/postService';
import { parseTags } from '@vibelab/core/validation';
import { resizeToBlob } from '@/lib/imageResize';
import { uploadThumbnailAction } from '../upload-action';
import { createPostAction, updatePostAction } from '../actions';
import '../../(auth)/auth.css';

const LIMITS = { title: 120, description: 2000 };

export interface SubmitInitial {
  editId: string;
  type: 'web' | 'app';
  title: string;
  tagline: string;
  link: string;
  iosLink: string | null;
  androidLink: string | null;
  tags: string[];
  img: string | null;
}

export function SubmitForm({ initial }: { initial?: SubmitInitial }) {
  const router = useRouter();
  const editId = initial?.editId ?? null;
  const [type, setType] = useState<'web' | 'app'>(initial?.type ?? 'web');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [tagline, setTagline] = useState(initial?.tagline ?? '');
  const [link, setLink] = useState(initial?.link ?? '');
  const [iosLink, setIosLink] = useState(initial?.iosLink ?? '');
  const [androidLink, setAndroidLink] = useState(initial?.androidLink ?? '');
  const [tagsRaw, setTagsRaw] = useState(initial?.tags.join(' ') ?? '');
  const [existingImg] = useState<string | null>(initial?.img ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(initial?.img ?? null);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    // 파일 비우면: 수정 모드는 기존 썸네일 미리보기 복원(실제로도 유지됨), 등록 모드는 없음.
    setPreview(f ? URL.createObjectURL(f) : existingImg);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (title.trim().length < 1) {
      setError('제목을 입력해주세요.');
      return;
    }
    // 링크 정책(서버 resolveLinks 와 동일): web=웹 링크 필수, app=스토어 중 최소 1개.
    if (type === 'web' && !link.trim()) {
      setError('작품 링크를 입력해주세요.');
      return;
    }
    if (type === 'app' && !iosLink.trim() && !androidLink.trim()) {
      setError('앱 작품은 App Store 또는 Play 스토어 링크 중 하나 이상이 필요해요.');
      return;
    }
    startTransition(async () => {
      try {
        // 새 파일 있으면 업로드, 없으면 기존 이미지 유지(수정 모드)
        let imgUrl: string | null = editId ? existingImg : null;
        if (file) {
          const blob = await resizeToBlob(file);
          const fd = new FormData();
          fd.append('file', blob, 'thumb.jpg');
          const up = await uploadThumbnailAction(fd);
          if (!up.ok) {
            setError(up.error);
            return;
          }
          imgUrl = up.url;
        }
        const input: PostInput = {
          type,
          title: title.trim(),
          tagline: tagline.trim(),
          link: link.trim(),
          iosLink: type === 'app' ? iosLink.trim() : undefined,
          androidLink: type === 'app' ? androidLink.trim() : undefined,
          tags: parseTags(tagsRaw),
          img: imgUrl,
        };
        const res = editId ? await updatePostAction(editId, input) : await createPostAction(input);
        if (res.ok && res.data) router.push(`/post/${res.data.id}`);
        else if (!res.ok) setError(res.error);
      } catch (err) {
        setError(err instanceof Error ? err.message : editId ? '수정에 실패했어요.' : '등록에 실패했어요.');
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="auth-field" style={{ display: 'flex', gap: 10 }}>
        {(['web', 'app'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className="auth-btn"
            style={{
              background: type === t ? 'var(--color-accent)' : 'var(--color-sunk)',
              color: type === t ? 'var(--color-white)' : 'var(--color-ink-soft)',
            }}
          >
            {t === 'web' ? '웹' : '앱'}
          </button>
        ))}
      </div>
      <label className="auth-field">
        <span className="auth-label">제목</span>
        <input
          className="auth-input"
          maxLength={LIMITS.title}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </label>
      <label className="auth-field">
        <span className="auth-label">설명</span>
        <textarea
          className="auth-input"
          rows={3}
          maxLength={LIMITS.description}
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          style={{ resize: 'vertical' }}
        />
      </label>
      {/* 링크: web=단일 웹 링크, app=iOS/Android 스토어 + 웹(선택). post_type 연동. */}
      {type === 'web' ? (
        <label className="auth-field">
          <span className="auth-label">작품 링크</span>
          <input
            className="auth-input"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            required
          />
        </label>
      ) : (
        <>
          <label className="auth-field">
            <span className="auth-label">App Store 링크 {!androidLink.trim() ? '*' : '(선택)'}</span>
            <input
              className="auth-input"
              type="url"
              inputMode="url"
              placeholder="https://apps.apple.com/..."
              value={iosLink}
              onChange={(e) => setIosLink(e.target.value)}
            />
          </label>
          <label className="auth-field">
            <span className="auth-label">Play 스토어 링크 {!iosLink.trim() ? '*' : '(선택)'}</span>
            <input
              className="auth-input"
              type="url"
              inputMode="url"
              placeholder="https://play.google.com/store/apps/..."
              value={androidLink}
              onChange={(e) => setAndroidLink(e.target.value)}
            />
          </label>
          <label className="auth-field">
            <span className="auth-label">웹/홈페이지 링크 (선택)</span>
            <input
              className="auth-input"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          </label>
        </>
      )}
      <label className="auth-field">
        <span className="auth-label">태그 (공백으로 구분, 최대 6개)</span>
        <input
          className="auth-input"
          value={tagsRaw}
          onChange={(e) => setTagsRaw(e.target.value)}
          placeholder="react ai 사이드프로젝트"
        />
      </label>
      <div className="auth-field">
        <span className="auth-label">썸네일 (선택)</span>
        <label className="file-drop">
          <input
            className="file-drop-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onFile}
          />
          <span className="file-drop-icon" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </span>
          <span className="file-drop-text">
            {file ? file.name : '이미지 선택'}
          </span>
          <span className="file-drop-cta">{file ? '변경' : '찾아보기'}</span>
        </label>
        <p className="auth-hint">JPG·PNG·WebP, 8MB 이하. (아이폰 HEIC는 JPG로 변환 후 올려주세요)</p>
      </div>
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview}
          alt="미리보기"
          style={{ width: '100%', borderRadius: 'var(--radius)', marginBottom: '1rem' }}
        />
      ) : null}
      {error ? <p className="auth-error">{error}</p> : null}
      <button className="auth-btn" type="submit" disabled={pending}>
        {pending ? (editId ? '수정 중…' : '올리는 중…') : editId ? '수정 완료' : '작품 올리기'}
      </button>
    </form>
  );
}
