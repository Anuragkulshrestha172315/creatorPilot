import type { YouTubeCaptionTrack } from '../types/youtubeOAuth.types.js';
import { AppError } from '../utils/AppError.js';

const GOOGLE_AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOCATION_ENDPOINT = 'https://oauth2.googleapis.com/revoke';
const YOUTUBE_API_ENDPOINT = 'https://youtube.googleapis.com/youtube/v3';
const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';

interface GoogleOAuthServiceOptions {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  fetchImpl?: typeof fetch;
}

interface GoogleTokenResponse {
  accessToken: string;
  refreshToken?: string;
}

interface JsonRecord {
  [key: string]: unknown;
}

const asRecord = (value: unknown): JsonRecord | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : null;

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
};

const reasonFromPayload = (payload: unknown): string => {
  const record = asRecord(payload);
  const error = asRecord(record?.error);
  const errors = Array.isArray(error?.errors) ? error.errors : [];
  const firstError = asRecord(errors[0]);
  const reason = firstError?.reason ?? record?.error;
  return typeof reason === 'string' ? reason : '';
};

const googleError = (status: number, payload: unknown, operation: string): AppError => {
  const reason = reasonFromPayload(payload);
  if (reason === 'invalid_grant' || status === 401) {
    return new AppError(401, 'YouTube access expired or was revoked. Reconnect with YouTube in Settings.');
  }
  if (['quotaExceeded', 'dailyLimitExceeded', 'userRateLimitExceeded', 'rateLimitExceeded'].includes(reason)) {
    return new AppError(503, 'YouTube API quota is exceeded. Try again later.');
  }
  if (status === 403 && operation === 'download') {
    return new AppError(403, 'YouTube refused the caption download. Check channel ownership and caption availability.');
  }
  if (status === 403) {
    return new AppError(403, 'YouTube denied caption permission. Confirm the authorized account owns this channel and granted youtube.force-ssl access.');
  }
  if (status === 404) {
    return new AppError(404, 'No captions are available for this video.');
  }
  return new AppError(503, 'Google or YouTube could not complete the authorization request. Try again later.');
};

export const createYouTubeOAuthService = ({
  clientId,
  clientSecret,
  redirectUri,
  fetchImpl = fetch,
}: GoogleOAuthServiceOptions) => {
  const request = async (
    url: string,
    init: RequestInit,
    operation: string,
  ): Promise<Response> => {
    try {
      const response = await fetchImpl(url, init);
      if (!response.ok) {
        const payload = parseJson(await response.text());
        throw googleError(response.status, payload, operation);
      }
      return response;
    } catch (error: unknown) {
      if (error instanceof AppError) throw error;
      throw new AppError(503, 'Google or YouTube could not be reached. Try again later.');
    }
  };

  const requestJson = async (
    url: string,
    init: RequestInit,
    operation: string,
  ): Promise<JsonRecord> => {
    const response = await request(url, init, operation);
    const payload = asRecord(parseJson(await response.text()));
    if (!payload) throw new AppError(502, 'Google or YouTube returned an invalid response.');
    return payload;
  };

  const authorizationUrl = (state: string): string => {
    const url = new URL(GOOGLE_AUTHORIZATION_ENDPOINT);
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: YOUTUBE_SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    }).toString();
    return url.toString();
  };

  const exchangeAuthorizationCode = async (
    code: string,
  ): Promise<{ accessToken: string; refreshToken: string }> => {
    const payload = await requestJson(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    }, 'exchange');
    if (
      typeof payload.access_token !== 'string' ||
      !payload.access_token ||
      typeof payload.refresh_token !== 'string' ||
      !payload.refresh_token
    ) {
      throw new AppError(502, 'Google did not provide the authorization tokens required. Revoke existing CreatorPilot access and reconnect.');
    }
    return { accessToken: payload.access_token, refreshToken: payload.refresh_token };
  };

  const refreshAccessToken = async (refreshToken: string): Promise<GoogleTokenResponse> => {
    const payload = await requestJson(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
      }),
    }, 'refresh');
    if (typeof payload.access_token !== 'string' || !payload.access_token) {
      throw new AppError(502, 'Google did not return an access token. Reconnect with YouTube in Settings.');
    }
    return {
      accessToken: payload.access_token,
      ...(typeof payload.refresh_token === 'string' ? { refreshToken: payload.refresh_token } : {}),
    };
  };

  const listAuthorizedChannels = async (accessToken: string): Promise<string[]> => {
    const channelIds: string[] = [];
    const seenPageTokens = new Set<string>();
    let pageToken: string | undefined;
    do {
      const url = new URL(`${YOUTUBE_API_ENDPOINT}/channels`);
      const searchParams = new URLSearchParams({
        part: 'id',
        mine: 'true',
        maxResults: '50',
      });
      if (pageToken) searchParams.set('pageToken', pageToken);
      url.search = searchParams.toString();
      const payload = await requestJson(url.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
      }, 'ownership');
      if (Array.isArray(payload.items)) {
        channelIds.push(
          ...payload.items
            .map(asRecord)
            .filter((item): item is JsonRecord => Boolean(item && typeof item.id === 'string'))
            .map((item) => item.id as string),
        );
      }
      const nextPageToken = payload.nextPageToken;
      if (typeof nextPageToken !== 'string') break;
      if (seenPageTokens.has(nextPageToken)) {
        throw new AppError(502, 'YouTube returned invalid channel pagination data.');
      }
      seenPageTokens.add(nextPageToken);
      pageToken = nextPageToken;
    } while (pageToken);
    return channelIds;
  };

  const listCaptions = async (videoId: string, accessToken: string): Promise<YouTubeCaptionTrack[]> => {
    const url = new URL(`${YOUTUBE_API_ENDPOINT}/captions`);
    url.search = new URLSearchParams({ part: 'snippet', videoId }).toString();
    const payload = await requestJson(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    }, 'list');
    if (!Array.isArray(payload.items)) return [];
    return payload.items.flatMap((item) => {
      const record = asRecord(item);
      const snippet = asRecord(record?.snippet);
      if (typeof record?.id !== 'string' || typeof snippet?.trackKind !== 'string') return [];
      if (
        snippet.isDraft === true ||
        snippet.status === 'failed' ||
        snippet.status === 'deleted' ||
        snippet.status === 'revoked'
      ) return [];
      return [{
        id: record.id,
        trackKind: snippet.trackKind,
        isDraft: snippet.isDraft === true,
      }];
    });
  };

  const downloadCaption = async (captionId: string, accessToken: string): Promise<string> => {
    const url = new URL(`${YOUTUBE_API_ENDPOINT}/captions/${encodeURIComponent(captionId)}`);
    url.searchParams.set('tfmt', 'srt');
    const response = await request(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'text/plain' },
    }, 'download');
    return response.text();
  };

  const revokeRefreshToken = async (refreshToken: string): Promise<void> => {
    await request(GOOGLE_REVOCATION_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: refreshToken }),
    }, 'revoke');
  };

  return {
    authorizationUrl,
    exchangeAuthorizationCode,
    refreshAccessToken,
    listAuthorizedChannels,
    listCaptions,
    downloadCaption,
    revokeRefreshToken,
  };
};

export type YouTubeOAuthService = ReturnType<typeof createYouTubeOAuthService>;
