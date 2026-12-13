import Image, { type ImageProps } from "next/image";

/** A screenshot of the app in the visitor's theme. The hidden one is never downloaded, because it loads lazily. */
export function Shot({ name, alt, className = "", ...rest }: Omit<ImageProps, "src"> & { name: string }) {
  return (
    <>
      <Image {...rest} src={`/showcase/${name}.jpg`} alt={alt} className={`${className} dark:hidden!`} />
      <Image {...rest} src={`/showcase/${name}-dark.jpg`} alt={alt} className={`${className} not-dark:hidden!`} />
    </>
  );
}
