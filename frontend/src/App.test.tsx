import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

test("home page renders in Russian by default and links to login", () => {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  expect(screen.getAllByText("Скрининг груди").length).toBeGreaterThan(0);
  expect(screen.getByRole("link", { name: "Пройти оценку риска" })).toHaveAttribute("href", "/login");
});
