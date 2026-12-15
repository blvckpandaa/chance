const chapters = [
  [0, "Скрининг в Узбекистане", "Oʻzbekistonda skrining"],
  [25, "Знакомство с Chance", "Chance bilan tanishuv"],
  [35, "Анкета и оценка риска", "Soʻrovnoma va xavfni baholash"],
  [53, "Запись и результаты", "Qabulga yozilish va natijalar"],
  [65, "Кабинет врача", "Shifokor kabineti"],
  [75, "Анализ снимков и ИИ", "Tasvirlar tahlili va sunʼiy intellekt"],
  [87, "Статистика клиники", "Klinika statistikasi"],
  [100, "О проекте", "Loyiha haqida"],
] as const;

const params = new URLSearchParams(location.search);
const uz = params.get("lang") === "uz";
const video = document.querySelector("video")!;
const play = document.querySelector<HTMLButtonElement>("#play")!;
const language = document.querySelector<HTMLAnchorElement>(".language")!;
const list = document.querySelector("ol")!;
const requested = Number(params.get("t"));
const start = chapters.some(([time]) => time === requested) ? requested : 0;

if (uz) {
  video.poster = "/watch-uz.jpg";
  document.documentElement.lang = "uz";
  document.title = "Chance qanday ishlaydi? · Video";
  document.querySelector("h1")!.textContent = "Chance qanday ishlaydi?";
  document.querySelector("#open")!.textContent = "Saytga oʻtish";
  document.querySelector("#start")!.textContent = "Koʻrish";
  document.querySelector("#chapters")!.textContent = "Boʻlimlar";
  document.querySelector("#note")!.textContent = "Maʼlumotlar toʻqima, tasvirlar sunʼiy yaratilgan. Saytga Telegram orqali kiriladi. Sunʼiy intellekt yordamida tasvirlarni tahlil qilish hozircha mavjud emas. Xulosani shifokor beradi.";
  document.querySelector("#error")!.textContent = "Video ochilmadi. Faylni yuklab koʻring.";
  document.querySelector("#download")!.textContent = "Videoni yuklab olish · 33 MB";
  language.lang = "ru";
  language.textContent = "Русский";
  video.setAttribute("aria-label", "Chance haqida video");
  for (const track of Array.from(video.textTracks)) {
    track.mode = track.language === "uz" ? "showing" : "disabled";
  }
}

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function select(time: number) {
  // Keep the highlighted chapter in sync with seeking and native fullscreen playback.
  const index = chapters.filter(([at]) => at <= time).length - 1;
  if (buttons[index]?.hasAttribute("aria-current")) return;
  for (const button of buttons) button.removeAttribute("aria-current");
  buttons[index]?.setAttribute("aria-current", "time");
  language.href = "?lang=" + (uz ? "ru" : "uz") + "&t=" + chapters[index][0];
}

function showControls() {
  play.hidden = true;
  video.controls = true;
}

function jump(seconds: number) {
  video.currentTime = seconds;
  void video.play().catch(showControls);
}

const buttons = chapters.map(([seconds, ruTitle, uzTitle]) => {
  const button = document.createElement("button");
  const time = document.createElement("span");
  time.textContent = clock(seconds);
  button.append(time, uz ? uzTitle : ruTitle);
  button.addEventListener("click", () => jump(seconds));
  list.appendChild(document.createElement("li")).appendChild(button);
  return button;
});

document.querySelector("nav")!.hidden = false;
function unavailable() {
  showControls();
  document.querySelector("#error")!.removeAttribute("hidden");
  for (const button of buttons) button.disabled = true;
}

video.addEventListener("error", unavailable);
video.addEventListener("play", showControls);
video.addEventListener("timeupdate", () => select(video.currentTime));
select(start);
if (video.error) {
  unavailable();
} else if (video.paused && !video.currentTime) {
  video.controls = false;
  play.hidden = false;
  if (start) document.querySelector("#duration")!.textContent = uz ? clock(start) + " dan" : "с " + clock(start);
  play.addEventListener("click", () => jump(start));
}
