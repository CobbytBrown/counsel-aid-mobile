/**
 * Data access for the signed-in user. Every call runs under the user's own Supabase session,
 * so row-level security keeps profiles, conversations, messages, documents and moot sessions
 * owner-scoped — the same guarantees the web app's server functions rely on.
 */
import { queryOptions } from '@tanstack/react-query';
import type { UIMessage } from 'ai';
import * as Crypto from 'expo-crypto';

import type { Database } from './database.types';
import { isValidSetup } from './shared/moot-rules';
import { supabase } from './supabase';

type Tables = Database['public']['Tables'];
export type Profile = Tables['profiles']['Row'];
export type Conversation = Tables['conversations']['Row'];
export type UserDocument = Tables['user_documents']['Row'];
export type MootSession = Tables['moot_sessions']['Row'];
export type KnowledgeDocument = Pick<Tables['knowledge_documents']['Row'], 'id' | 'title' | 'source_url' | 'jurisdiction' | 'source_kind' | 'approved' | 'created_at'>;
export type Assessment = Record<'structure' | 'authority' | 'bench' | 'etiquette', { score: number; comment: string }> & {
  summary: string;
  improvements: string[];
};

async function userId() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Sign in to continue.');
  return id;
}

// ---- Workspace -------------------------------------------------------------

export const workspaceQuery = () =>
  queryOptions({
    queryKey: ['workspace'],
    queryFn: async () => {
      const id = await userId();
      const [profile, conversations, documents] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', id).single(),
        supabase.from('conversations').select('*').order('updated_at', { ascending: false }).limit(100),
        supabase.from('user_documents').select('id,user_id,name,storage_path,mime_type,size_bytes,created_at').order('created_at', { ascending: false }).limit(100),
      ]);
      if (profile.error || conversations.error || documents.error) throw new Error('Your workspace could not be loaded. Please try again.');
      return { profile: profile.data, conversations: conversations.data, documents: documents.data as UserDocument[] };
    },
  });

export async function updateProfile(values: Pick<Profile, 'full_name' | 'professional_category' | 'institution' | 'theme'>) {
  const r = await supabase.from('profiles').update(values).eq('id', await userId());
  if (r.error) throw new Error('Your profile could not be saved.');
}

// ---- Study conversations ---------------------------------------------------

export const conversationQuery = (id: string) =>
  queryOptions({
    queryKey: ['conversation', id],
    queryFn: async () => {
      const thread = await supabase.from('conversations').select('*').eq('id', id).single();
      if (thread.error) throw new Error('Conversation unavailable.');
      const messages = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at');
      if (messages.error) throw new Error('Messages could not be loaded.');
      return { thread: thread.data, messages: messages.data.map((m) => m.message as unknown as UIMessage) };
    },
  });

export async function createConversation() {
  const r = await supabase.from('conversations').insert({ user_id: await userId() }).select('id').single();
  if (r.error) throw new Error('Could not create a conversation.');
  return r.data;
}

export async function renameConversation(id: string, title: string) {
  const value = title.trim().slice(0, 200);
  if (!value) throw new Error('Enter a conversation name.');
  const r = await supabase.from('conversations').update({ title: value }).eq('id', id);
  if (r.error) throw new Error('Conversation could not be updated.');
}

export async function deleteConversation(id: string) {
  const r = await supabase.from('conversations').delete().eq('id', id);
  if (r.error) throw new Error('Conversation could not be deleted.');
}

export async function saveResponse(conversationId: string, sdkId: string) {
  const r = await supabase.from('messages').update({ saved: true }).eq('conversation_id', conversationId).eq('sdk_id', sdkId);
  if (r.error) throw new Error('Response could not be saved.');
}

// ---- Private documents -----------------------------------------------------

const BUCKET = 'private-documents';

export async function uploadDocument(file: { name: string; mimeType: string; size: number; bytes: Uint8Array; extractedText: string }) {
  const id = await userId();
  const path = `${id}/${Crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const body = file.bytes.buffer.slice(file.bytes.byteOffset, file.bytes.byteOffset + file.bytes.byteLength) as ArrayBuffer;
  const stored = await supabase.storage.from(BUCKET).upload(path, body, { contentType: file.mimeType });
  if (stored.error) throw new Error(stored.error.message);
  const row = await supabase.from('user_documents').insert({
    user_id: id,
    name: file.name,
    storage_path: path,
    mime_type: file.mimeType,
    size_bytes: file.size,
    extracted_text: file.extractedText,
  });
  if (row.error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw new Error(row.error.message);
  }
}

export async function deleteDocument(doc: Pick<UserDocument, 'id' | 'storage_path'>) {
  const r = await supabase.storage.from(BUCKET).remove([doc.storage_path]);
  if (r.error) throw new Error('Document could not be deleted.');
  const row = await supabase.from('user_documents').delete().eq('id', doc.id);
  if (row.error) throw new Error('Document record could not be removed.');
}

export async function documentDownloadUrl(path: string) {
  const r = await supabase.storage.from(BUCKET).createSignedUrl(path, 60);
  if (r.error) throw new Error('Download failed.');
  return r.data.signedUrl;
}

// ---- Knowledge library -----------------------------------------------------

export const knowledgeQuery = () =>
  queryOptions({
    queryKey: ['knowledge'],
    queryFn: async () => {
      const [docs, roles] = await Promise.all([
        supabase.from('knowledge_documents').select('id,title,source_url,jurisdiction,source_kind,approved,created_at').order('created_at', { ascending: false }).limit(200),
        supabase.from('user_roles').select('role').eq('user_id', await userId()),
      ]);
      if (docs.error || roles.error) throw new Error('Knowledge library could not be loaded.');
      return { documents: docs.data as KnowledgeDocument[], canEdit: roles.data.some((r) => r.role === 'admin' || r.role === 'knowledge_editor') };
    },
  });

export async function searchKnowledge(query: string) {
  const r = await supabase.rpc('search_knowledge', { search_query: query.trim().slice(0, 1000) });
  if (r.error) throw new Error('The approved library could not be searched.');
  return r.data;
}

// ---- Moot court ------------------------------------------------------------

export const mootsQuery = () =>
  queryOptions({
    queryKey: ['moots'],
    queryFn: async () => {
      const r = await supabase.from('moot_sessions').select('id,title,court,side,status,updated_at').order('updated_at', { ascending: false }).limit(50);
      if (r.error) throw new Error('Your moot sessions could not be loaded.');
      return r.data;
    },
  });

export const mootQuery = (id: string) =>
  queryOptions({
    queryKey: ['moot', id],
    queryFn: async () => {
      const r = await supabase.from('moot_sessions').select('*').eq('id', id).single();
      if (r.error) throw new Error('Moot session unavailable.');
      return r.data;
    },
  });

export async function createMoot(input: {
  title: string;
  court: string;
  proceeding: string;
  side: string;
  problem: string;
  mode: 'text' | 'voice';
  timer_minutes: number | null;
}) {
  // Same validation as the web app's createMoot server function, using the shared moot rules.
  const title = input.title.trim().slice(0, 120) || 'My moot problem';
  const problem = input.problem.trim();
  if (problem.length < 80) throw new Error('Describe the problem in at least a few sentences.');
  if (problem.length > 20000) throw new Error('Keep the problem under 20,000 characters.');
  if (!isValidSetup(input.court, input.proceeding, input.side)) throw new Error('Choose a party that fits this court and proceeding.');
  const r = await supabase
    .from('moot_sessions')
    .insert({ ...input, title, problem, user_id: await userId() })
    .select('id')
    .single();
  if (r.error) throw new Error('The hearing could not be created.');
  return r.data;
}

export async function deleteMoot(id: string) {
  const r = await supabase.from('moot_sessions').delete().eq('id', id);
  if (r.error) throw new Error('Session could not be deleted.');
}
