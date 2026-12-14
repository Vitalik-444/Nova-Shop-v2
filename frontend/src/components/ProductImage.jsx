import { useEffect, useState } from "react";

const FALLBACK_IMAGE = "/images/product-placeholder.png";

export default function ProductImage({ src, ...props }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <img
      {...props}
      src={failed || !src ? FALLBACK_IMAGE : src}
      onError={() => {
        if (!failed && src) setFailed(true);
      }}
    />
  );
}
