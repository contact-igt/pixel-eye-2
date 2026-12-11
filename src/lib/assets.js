import ASSET_MANIFEST from "@/lib/assetManifest";

export const getAssetObjectKey = (localPath) => ASSET_MANIFEST[localPath] || null;

export const getAssetCdnOrigin = () =>
  (process.env.NEXT_PUBLIC_ASSET_CDN_URL || "").trim().replace(/\/+$/, "");

export const getAssetUrl = (localPath) => {
  const objectKey = getAssetObjectKey(localPath);
  const origin = getAssetCdnOrigin();

  if (!objectKey || !origin) return localPath;

  return `${origin}/${objectKey.split("/").map(encodeURIComponent).join("/")}`;
};
