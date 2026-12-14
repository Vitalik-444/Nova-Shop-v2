const FALLBACK_IMAGE = "/images/product-placeholder.png";

export default function ProductImage({ src, ...props }) {
  return (
    <img
      {...props}
      src={src || FALLBACK_IMAGE}
      onError={event => {
        const image = event.currentTarget;
        if (image.dataset.fallbackApplied) {
          image.style.visibility = "hidden";
          return;
        }
        image.dataset.fallbackApplied = "true";
        image.src = FALLBACK_IMAGE;
      }}
    />
  );
}
