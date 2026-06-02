import "server-only";

/** 是否运行在公开归档模式（仅 Server Component 可用） */
export const isPublicArchive = !!process.env.VERCEL;
