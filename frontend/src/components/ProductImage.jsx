import { useState } from "react";

const FALLBACK_IMAGE = "/images/product-placeholder.png";

export default function ProductImage({ src, ...props }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showFallback = !src || failedSrc === src;

  return (
    <img
      {...props}
      src={showFallback ? FALLBACK_IMAGE : src}
      onError={() => {
        if (src && failedSrc !== src) setFailedSrc(src);
      }}
    />
  );
}
