import { useId } from "react";
import { useTranslation } from "react-i18next";
import ru from "../locales/ru.json";

export const regionCodes = Object.keys(ru.regions);

export default function RegionSelect({ value, onChange, optional = false }: {
  value: string;
  onChange: (region: string) => void;
  optional?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const regions = regionCodes.map(code => ({ code, name: t(`regions.${code}`) }))
    .sort((a, b) => a.name.localeCompare(b.name, i18n.language));
  return (
    <div className="field">
      <label htmlFor={id}>{t(optional ? "directory.optionalRegion" : "directory.region")}</label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{t(optional ? "directory.noRegion" : "directory.all")}</option>
        {regions.map(r => <option key={r.code} value={r.code}>{r.name}</option>)}
      </select>
    </div>
  );
}
