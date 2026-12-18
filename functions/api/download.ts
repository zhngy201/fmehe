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

export const onRequestGet = async ({ env, request }: any) => {
  try {
    const urlObj = new URL(request.url);
    const id = urlObj.searchParams.get("id");
    const isDownload = urlObj.searchParams.get("download") === "1";

    if (!id) {
      return new Response(JSON.stringify({ error: "缺少文件 ID" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!env.DB) {
      return new Response(JSON.stringify({ error: "缺少 D1 绑定 DB" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const file: any = await env.DB.prepare(
      "SELECT id, name, r2_key, size, mime FROM files WHERE id = ?"
    )
      .bind(id)
      .first();

    if (!file) {
      return new Response(JSON.stringify({ error: `未找到文件 id=${id}` }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!file.r2_key) {
      return new Response(JSON.stringify({ error: "数据库中的 r2_key 为空" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const accessKeyId = "005e608303e241400000000003";
    const secretAccessKey = "K005d6yYcBkfuGbvb94hWHKBu9pjVGo";
    const endpoint = "https://s3.us-east-005.backblazeb2.com";
    const bucket = "fmehe-b2";

    const aws = new AwsClient({
      accessKeyId,
      secretAccessKey,
      service: "s3",
      region: "us-east-005",
    });

    const safeKey = file.r2_key
      .split("/")
      .map((seg: string) => encodeURIComponent(seg))
      .join("/");

    const b2Url = `${endpoint}/${encodeURIComponent(bucket)}/${safeKey}`;

    const res = await aws.fetch(b2Url, { method: "GET" });

    if (!res.ok) {
      const text = await res.text();
      return new Response(
        JSON.stringify({
          error: "B2 拉取失败",
          status: res.status,
          b2Response: text.slice(0, 500),
          b2Url,
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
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
    return new Response(
      JSON.stringify({
        error: "下载接口异常",
        message: error?.message || String(error),
        stack: error?.stack,
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
