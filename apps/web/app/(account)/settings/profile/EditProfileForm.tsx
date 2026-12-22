'use client';

/**
 * 프로필 편집 폼 — 닉네임·소개·아바타(Canvas 리사이즈→업로드 재사용).
 */
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { resizeToBlob } from '@/lib/imageResize';
import { uploadThumbnailAction } from '@/app/(write)/upload-action';
import { updateProfileAction } from '../../actions';

const NICK_MAX = 20;
const BIO_MAX = 160;

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

export function EditProfileForm({
  initialNickname,
  initialBio,
  initialAvatar,
}: {
  initialNickname: string;
  initialBio: string;
  initialAvatar: string | null;
}) {
  const router = useRouter();
  const [nickname, setNickname] = useState(initialNickname);
  const [bio, setBio] = useState(initialBio);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatar);
  const [preview, setPreview] = useState<string | null>(initialAvatar);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    if (f) setPreview(URL.createObjectURL(f));
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const nick = nickname.trim();
    if (nick.length < 1 || nick.length > NICK_MAX) {
      setError(`닉네임은 1~${NICK_MAX}자로 입력해주세요.`);
      return;
    }
    startTransition(async () => {
      try {
        let nextAvatar = avatarUrl;
        if (file) {
          const blob = await resizeToBlob(file, 400);
          const fd = new FormData();
          fd.append('file', blob, 'avatar.jpg');
          const up = await uploadThumbnailAction(fd);
          if (!up.ok) {
            setError(up.error);
            return;
          }
          nextAvatar = up.url;
          setAvatarUrl(up.url);
        }
        const res = await updateProfileAction({ nickname: nick, bio: bio.trim(), avatarUrl: nextAvatar });
        if (res.ok) {
          router.push('/settings');
          router.refresh();
        } else {
          setError(res.error);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : '저장에 실패했어요.');
      }
    });
  }

  return (
    <form onSubmit={save} noValidate>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: '1.5rem' }}>
        <span
          style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            background: 'var(--color-accent-wash)',
            color: 'var(--color-accent)',
            display: 'grid',
            placeItems: 'center',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '1.75rem',
            overflow: 'hidden',
            border: '1px solid var(--color-border)',
          }}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            initial(nickname || '?')
          )}
        </span>
        <label className="auth-social" style={{ width: 'auto', cursor: 'pointer' }}>
          사진 변경
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onFile}
            style={{ display: 'none' }}
          />
        </label>
      </div>

      <label className="auth-field">
        <span className="auth-label">닉네임</span>
        <input
          className="auth-input"
          maxLength={NICK_MAX}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          required
        />
      </label>
      <label className="auth-field">
        <span className="auth-label">소개</span>
        <textarea
          className="auth-input"
          rows={3}
          maxLength={BIO_MAX}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="바이브코딩으로 뭐든 만듭니다"
          style={{ resize: 'vertical' }}
        />
        <p className="auth-hint">
          {bio.length}/{BIO_MAX}
        </p>
      </label>
      {error ? <p className="auth-error">{error}</p> : null}
      <button className="auth-btn" type="submit" disabled={pending || !nickname.trim()}>
        {pending ? '저장 중…' : '저장'}
      </button>
    </form>
  );
}
