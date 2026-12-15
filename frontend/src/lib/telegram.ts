import { api, type User } from "./api";

export interface AuthMethods {
  telegram: boolean;
  sms: boolean;
}

export interface Session {
  access: string;
  refresh: string;
  user: User;
}

export interface Ticket {
  ticket: string;
  expires_in: number;
  url?: string;
}

interface Bridge {
  initData: string;
  ready(): void;
  expand(): void;
  isVersionAtLeast(version: string): boolean;
  requestContact(callback: (shared: boolean) => void): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: Bridge };
  }
}

export function loadBridge(): Promise<Bridge> {
  return new Promise((resolve, reject) => {
    const connect = () => {
      const bridge = window.Telegram?.WebApp;
      if (!bridge?.initData) return reject(new Error("Missing Telegram launch data"));
      try {
        bridge.ready();
        bridge.expand();
        resolve(bridge);
      } catch (error) {
        reject(error);
      }
    };
    if (window.Telegram?.WebApp) return connect();
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-web-app.js?65";
    script.onload = connect;
    script.onerror = () => reject(new Error("Telegram bridge unavailable"));
    document.head.appendChild(script);
  });
}

export const beginLogin = (language: string, initData?: string) =>
  api<Session | Ticket>("/auth/telegram/start/", {
    method: "POST", retry: false, body: { language, init_data: initData },
  });

export const exchange = (ticket: string, code?: string) =>
  api<Session | { pending: true }>("/auth/telegram/verify/", {
    method: "POST", retry: false, body: { ticket, code },
  });
