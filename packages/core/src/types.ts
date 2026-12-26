/**
 * @vibelab/core — 공유 도메인 타입.
 * 앱 preview/src/data.ts 의 Post/Comment 와 정합(웹 소비용 서브셋).
 */

export type PostType = 'web' | 'app';

/** Supabase posts 행 raw (앱 postService.ts RawPost 계승) */
export interface RawPost {
  id: string;
  author_id: string;
  post_type: PostType;
  title: string;
  description: string | null;
  link_url: string;
  ios_link: string | null;
  android_link: string | null;
  thumbnail_url: string | null;
  tags: string[];
  like_count: number;
  comment_count: number;
  created_at: string;
  status: string;
  author: { nickname: string; avatar_url: string | null } | null;
}

/** 앱 UI가 소비하는 Post 형태(시각 비의존 — ago/score는 클라에서 파생) */
export interface Post {
  id: string;
  type: PostType;
  title: string;
  tagline: string;
  maker: string;
  makerImg: string;
  img: string | null;
  votes: number;
  comments: number;
  tags: string[];
  link: string;
  iosLink: string | null;
  androidLink: string | null;
  authorId: string;
  createdAt: string;
}

export interface RawComment {
  id: string;
  body: string;
  created_at: string;
  user_id: string;
  like_count: number;
  user: { nickname: string; avatar_url: string | null } | null;
}

export interface Comment {
  id: string;
  user: string;
  userImg: string;
  body: string;
  likes: number;
  authorId: string;
  createdAt: string;
}
