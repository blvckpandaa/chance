import { fireEvent, screen, within } from "@testing-library/react";
import { setLang } from "../lib/i18n";
import { mockFetch, renderAt } from "../test/utils";
import Landing from "./Landing";

beforeEach(() => {
  localStorage.clear();
  setLang("ru");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("the public example compares five-year estimates and carries the visit time into both channels offline", () => {
  const fetch = mockFetch(() => ({ status: 404 }));
  renderAt(<Landing />);
  expect(screen.getByText(/Около 12 случаев/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /В среднем/ }));
  expect(screen.getByText(/Около 10 случаев/)).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Выбрать время в примере" }));
  expect(screen.getByRole("tab", { name: "Запись к врачу" })).toHaveFocus();
  const calendar = within(screen.getByRole("tabpanel"));
  fireEvent.click(calendar.getByRole("button", { name: /17 марта 2027/ }));
  fireEvent.click(calendar.getByRole("button", { name: "14:00" }));
  fireEvent.click(screen.getByRole("button", { name: "Посмотреть напоминание" }));
  const reminder = within(screen.getByRole("tabpanel"));
  expect(reminder.getByText("Chance · SMS")).toBeVisible();
  expect(reminder.getByText(/17 марта 2027.*14:00/)).toBeVisible();
  fireEvent.click(reminder.getByRole("button", { name: "Telegram" }));
  expect(reminder.getByText("Chance · Telegram")).toBeVisible();
  expect(reminder.getByText(/17 марта 2027.*14:00/)).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});

test("keyboard navigation moves focus to the active step and wraps around", () => {
  renderAt(<Landing />);
  const active = () => screen.getByRole("tab", { selected: true });
  const change = (key: string, name: string) => {
    fireEvent.keyDown(active(), { key });
    expect(active()).toHaveAccessibleName(name);
    expect(active()).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName(name);
  };
  change("ArrowLeft", "Напоминания");
  change("Home", "Оценка риска");
  change("ArrowRight", "Запись к врачу");
  change("End", "Напоминания");
  change("ArrowRight", "Оценка риска");
});

test("the model explanation and source can be opened and closed in Uzbek", () => {
  setLang("uz");
  const view = renderAt(<Landing />);
  const model = screen.getByRole("button", { name: "Natijadagi foiz nimani anglatadi?" });
  expect(model).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(model);
  expect(model).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("link", { name: /NCI/ })).toHaveAttribute("href", "https://bcrisktool.cancer.gov/about.html");
  fireEvent.click(model);
  expect(screen.queryByRole("link", { name: /NCI/ })).toBeNull();
  view.unmount();
  setLang("ru");
});

test("Escape returns focus to the menu button", () => {
  renderAt(<Landing />);
  const menu = screen.getByRole("button", { name: "Меню" });
  fireEvent.click(menu);
  expect(menu).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(menu).toHaveFocus();
});
