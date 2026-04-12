import { hasSupabaseConfig, supabase } from "./supabase";

const VISITOR_ID_STORAGE_KEY = "axium-visitor-id";
const SESSION_ID_STORAGE_KEY = "axium-session-id";

function createStableId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `id-${Date.now()}-${Math.round(Math.random() * 1e9)}`;
}

function normalizeIdeaRow(row) {
  return {
    id: row.id,
    author: row.author_name,
    text: row.idea_text,
    section: row.section_key,
    likes: row.applause_count ?? 0,
    liked: Boolean(row.liked_by_visitor),
    createdAt: Date.parse(row.created_at) || Date.now(),
  };
}

function unwrapSingleRow(data) {
  if (Array.isArray(data)) {
    return data[0] ?? null;
  }

  return data ?? null;
}

function buildClientMetadata() {
  if (typeof window === "undefined") {
    return {};
  }

  return {
    language: typeof navigator !== "undefined" ? navigator.language : null,
    pathname: window.location.pathname,
    screen: window.screen ? `${window.screen.width}x${window.screen.height}` : null,
    timezone:
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : null,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
  };
}

export function getSiteIdentity() {
  if (typeof window === "undefined") {
    return {
      visitorId: createStableId(),
      sessionId: createStableId(),
    };
  }

  let visitorId = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
  if (!visitorId) {
    visitorId = createStableId();
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, visitorId);
  }

  let sessionId = window.sessionStorage.getItem(SESSION_ID_STORAGE_KEY);
  if (!sessionId) {
    sessionId = createStableId();
    window.sessionStorage.setItem(SESSION_ID_STORAGE_KEY, sessionId);
  }

  return { visitorId, sessionId };
}

export async function startSiteSession({ visitorId, sessionId, initialView }) {
  if (!hasSupabaseConfig || !supabase) {
    return { data: null, error: null };
  }

  return supabase.rpc("start_site_session", {
    p_visitor_id: visitorId,
    p_session_id: sessionId,
    p_initial_view: initialView,
    p_referrer: typeof document !== "undefined" ? document.referrer || null : null,
    p_user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
    p_metadata: buildClientMetadata(),
  });
}

export async function trackSiteEvent({
  visitorId,
  sessionId,
  eventName,
  viewName,
  payload = {},
}) {
  if (!hasSupabaseConfig || !supabase) {
    return { data: null, error: null };
  }

  return supabase.rpc("log_site_event", {
    p_visitor_id: visitorId,
    p_session_id: sessionId,
    p_event_name: eventName,
    p_view_name: viewName,
    p_payload: payload,
  });
}

export async function fetchIdeaFeed({ visitorId }) {
  if (!hasSupabaseConfig || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase.rpc("get_idea_feed", {
    p_visitor_id: visitorId,
  });

  return {
    data: (data ?? []).map(normalizeIdeaRow),
    error,
  };
}

export async function createIdeaPost({
  visitorId,
  sessionId,
  authorName,
  sectionKey,
  ideaText,
}) {
  if (!hasSupabaseConfig || !supabase) {
    return { data: null, error: null };
  }

  const { data, error } = await supabase.rpc("create_idea_post", {
    p_visitor_id: visitorId,
    p_session_id: sessionId,
    p_author_name: authorName,
    p_section_key: sectionKey,
    p_idea_text: ideaText,
  });

  return {
    data: unwrapSingleRow(data) ? normalizeIdeaRow(unwrapSingleRow(data)) : null,
    error,
  };
}

export async function toggleIdeaApplause({
  visitorId,
  sessionId,
  postId,
  liked,
}) {
  if (!hasSupabaseConfig || !supabase) {
    return { data: null, error: null };
  }

  const { data, error } = await supabase.rpc("toggle_idea_applause", {
    p_visitor_id: visitorId,
    p_session_id: sessionId,
    p_post_id: postId,
    p_liked: liked,
  });

  const row = unwrapSingleRow(data);
  return {
    data: row
      ? {
          postId: row.post_id,
          likes: row.applause_count,
          liked: Boolean(row.liked_by_visitor),
        }
      : null,
    error,
  };
}

export async function submitQuizAttempt({
  visitorId,
  sessionId,
  resultSection,
  scores,
  answers,
}) {
  if (!hasSupabaseConfig || !supabase) {
    return { data: null, error: null };
  }

  return supabase.rpc("submit_quiz_attempt", {
    p_visitor_id: visitorId,
    p_session_id: sessionId,
    p_result_section: resultSection,
    p_scores: scores,
    p_answers: answers,
  });
}