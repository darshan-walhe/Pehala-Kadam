import { resolveApiUrl } from '../utils/apiUrl';

export const API_BASE_URL = resolveApiUrl();

export class ApiClient {
  constructor() {
    this.token = null;
  }

  setToken(token) {
    this.token = token;
  }

  async request(path, { method = 'GET', body, headers = {} } = {}) {
    const url = `${API_BASE_URL}${path}`;
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: { message: text || 'Invalid server response' } };
    }

    if (!res.ok) {
      const errMsg = data?.error?.message || `Request failed (${res.status})`;
      const err = new Error(errMsg);
      err.code = data?.error?.code || 'API_ERROR';
      err.status = res.status;
      throw err;
    }

    return data;
  }

  async uploadVoice({ uri, mimeType = 'audio/m4a', language = 'en', context = {}, history = [] }) {
    const url = `${API_BASE_URL}/assistant/voice`;
    const formData = new FormData();
    formData.append('audio', {
      uri,
      name: 'voice-query.m4a',
      type: mimeType,
    });
    formData.append('language', language);
    formData.append('context', JSON.stringify(context));
    formData.append('history', JSON.stringify(history));

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: formData,
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || 'Voice upload failed');
    }
    return data;
  }
}

export const api = new ApiClient();
