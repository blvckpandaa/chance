import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ru from "../locales/ru.json";
import uz from "../locales/uz.json";

export const LANGS = ["uz", "ru"] as const;
export type Lang = (typeof LANGS)[number];

const saved = typeof localStorage !== "undefined" ? localStorage.getItem("lang") : null;
const initialLang = saved === "uz" ? "uz" : "ru";
document.documentElement.lang = initialLang;

i18n.use(initReactI18next).init({
  resources: { ru: { translation: ru }, uz: { translation: uz } },
  lng: initialLang,
  fallbackLng: "ru",
  interpolation: { escapeValue: false },
});

export function setLang(lang: Lang) {
  localStorage.setItem("lang", lang);
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
}

export default i18n;
