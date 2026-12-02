import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import styles from "./Logo.module.scss";

const GRAPHQL_URL = import.meta.env.VITE_GRAPHQL_URL + "/v1/graphql";

const fetchCobranding = async () => {
  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: `query {
        options(where: { key: { _in: ["cobranding_logo_url", "cobranding_logo_alt_text", "cobranding_logo_size"] } }) {
          key
          value
        }
      }`,
    }),
  });
  const json = await res.json();
  const rows: { key: string; value: string }[] = json?.data?.options ?? [];
  return Object.fromEntries(rows.map(({ key, value }) => [key, value]));
};

export const Logo = () => {
  const { data } = useQuery({
    queryKey: ["cobranding"],
    queryFn: fetchCobranding,
    staleTime: 5 * 60 * 1000,
  });

  // Remember which URL failed so a broken cobrand image is hidden instead of
  // leaving a broken-image icon (which VoiceOver announces as an unlabeled image).
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const cobrandUrl = data?.cobranding_logo_url?.trim();
  // Whitespace-only alt is treated by some screen readers as missing and makes
  // them fall back to reading the file name, so normalize it to "".
  const cobrandAlt = data?.cobranding_logo_alt_text?.trim() ?? "";
  const cobrandSize = Number(data?.cobranding_logo_size) || 150;
  const showCobrand = !!cobrandUrl && failedUrl !== cobrandUrl;

  return (
    <div className={styles.logo}>
      {showCobrand && (
        <img
          src={cobrandUrl}
          alt={cobrandAlt}
          // Safari/VoiceOver can expose SVG <img>s as a "group" and read the
          // SVG's internal text; role="img" forces a single labeled image.
          // With empty alt the image is decorative, so leave the role off.
          role={cobrandAlt ? "img" : undefined}
          style={{ maxWidth: cobrandSize }}
          className={styles.cobrandLogo}
          onError={() => setFailedUrl(cobrandUrl)}
        />
      )}
      <Link to="/">
        {/* The image is the link's only content, so its alt is the link name:
            describe where the link goes, not just the brand. */}
        <img
          className={styles.logoImg}
          src="/logo.svg"
          alt="Equalify home"
          role="img"
        />
      </Link>
    </div>
  );
};
