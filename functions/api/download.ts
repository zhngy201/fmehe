import { AwsClient } from "aws4fetch";

function guessMime(name: string, fallback?: string | null) {
  if (fallback && fallback !== "application/octet-stream" && fallback !== "text/plain") {
    return fallback;
  }
  const ext = name.split(".").pop()?.toLowerCase() || "";
  const map: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    bmp: "image/bmp",
    mp4: "video/mp4",
    webm: "video/webm",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    pdf: "application/pdf",
    zip: "application/zip",
    rar: "application/vnd.rar",
    "7z": "application/x-7z-compressed",
    apk: "application/vnd.android.package-archive",
    txt: "text/plain; charset=utf-8",
  };
  return map[ext] || fallback || "application/octet-stream";
}

export const onRequestGet = async ({ env, request }) => {
  const urlObj = new URL(request.url);
  const id = urlObj.searchParams.get("id");
  const isDownload = urlObj.searchParams.get("download") === "1";

  if (!id) return new Response("缺少文件 ID", { status: 400 });

  const file: any = await env.DB.prepare(
    "SELECT name, r2_key, mime FROM files WHERE id = ?"
  )
    .bind(id)
    .first();

  if (!file) return new Response("文件不存在", { status: 404 });

  const aws = new AwsClient({
    accessKeyId: "005e608303e241400000000003",
    secretAccessKey: "K005d6yYcBkfuGbvb94hWHKBu9pjVGo",
    service: "s3",
    region: "auto",
  });

  const endpoint = "https://s3.us-east-005.backblazeb2.com";
  const bucket = "fmehe-b2";
  const b2Url = new URL(`${endpoint}/${bucket}/${file.r2_key}`);

  try {
    const res = await aws.fetch(b2Url.toString(), { method: "GET" });
    if (!res.ok) {
      return new Response(`B2 拉取失败 (${res.status})`, { status: 502 });
    }

    const mime = guessMime(file.name, file.mime);
    const encodedName = encodeURIComponent(file.name);
    const asciiName = file.name.replace(/[^\x20-\x7E]/g, "_");

    const disposition = isDownload
      ? `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`
      : `inline; filename="${asciiName}"; filename*=UTF-8''${encodedName}`;

    return new Response(res.body, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Disposition": disposition,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error: any) {
    return new Response(`下载代理出错: ${error.message}`, { status: 500 });
  }
};
