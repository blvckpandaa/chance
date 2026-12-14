import { useEffect, useState } from "react";
import { fetchImageUrl } from "../lib/api";

export default function AuthImage({ path, alt }: { path: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    fetchImageUrl(path).then((u) => {
      if (cancelled) {
        if (u) URL.revokeObjectURL(u);
        return;
      }
      url = u;
      setSrc(u);
      setFailed(!u);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);

  if (failed) return <div className="img-placeholder">—</div>;
  if (!src) return <div className="img-placeholder" aria-busy="true" />;
  return <img src={src} alt={alt} />;
}
