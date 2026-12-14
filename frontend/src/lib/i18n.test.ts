import ru from "../locales/ru.json";
import uz from "../locales/uz.json";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

test("uz and ru dictionaries have the same keys", () => {
  expect(keys(uz).sort()).toEqual(keys(ru).sort());
});
