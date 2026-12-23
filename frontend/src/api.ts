import Constants from "expo-constants";

import { storage } from "@/src/utils/storage";
import type { Language } from "@/src/i18n";

const apiBase = String(Constants.expoConfig?.extra?.backendUrl ?? process.env.EXPO_PUBLIC_BACKEND_URL ?? "").replace(/\/$/, "");
export const API_URL = apiBase;

export type Task = { id: string; title: string; crop: string; plot: string; due_date: string; priority: string; completed: boolean };
export type Sale = { id: string; crop: string; quantity: string; expected_price: string; market: string; sale_date: string; status: string };
export type PhotoNote = { id: string; file_id: string; crop: string; plot: string; note: string; created_at: string };

export async function getClientId(): Promise<string> {
  const saved = await storage.getItem("kisan_client_id", "");
  if (saved) return saved;
  const created = `device-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await storage.setItem("kisan_client_id", created);
  return created;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const clientId = await getClientId();
  const headers = { "Content-Type": "application/json", "X-Client-Id": clientId, ...(init.headers ?? {}) };
  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.detail || "Request failed");
  return response.json() as Promise<T>;
}

export async function streamAssistant(message: string, language: Language, sessionId: string | null, onDelta: (text: string) => void): Promise<string> {
  const clientId = await getClientId();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let consumed = 0;
    let finalSession = sessionId ?? "";
    const consume = (body: string) => {
      const fresh = body.slice(consumed);
      consumed = body.length;
      fresh.split("\n\n").forEach((part) => {
        if (!part.startsWith("data: ")) return;
        try {
          const event = JSON.parse(part.slice(6)) as { delta?: string; done?: boolean; session_id?: string; error?: string };
          if (event.delta) onDelta(event.delta);
          if (event.session_id) finalSession = event.session_id;
          if (event.error) reject(new Error(event.error));
        } catch {
          // An incomplete SSE frame will be consumed with the next progress event.
        }
      });
    };
    xhr.open("POST", `${API_URL}/api/assistant/stream`);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.setRequestHeader("X-Client-Id", clientId);
    xhr.onprogress = () => consume(xhr.responseText);
    xhr.onload = () => { consume(xhr.responseText); resolve(finalSession); };
    xhr.onerror = () => reject(new Error("Assistant connection failed"));
    xhr.send(JSON.stringify({ client_id: clientId, message, language, session_id: sessionId }));
  });
}

export async function speak(text: string, language: Language): Promise<string> {
  const result = await apiFetch<{ file_id: string }>("/api/tts", { method: "POST", body: JSON.stringify({ client_id: await getClientId(), text, language }) });
  return `${API_URL}/api/files/${result.file_id}?client_id=${encodeURIComponent(await getClientId())}`;
}