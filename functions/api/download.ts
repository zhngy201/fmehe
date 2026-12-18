async function getB2Signature(accessKey: string, secretKey: string, method: string, url: string) {
  const urlObj = new URL(url);
  const host = urlObj.host;
  const path = urlObj.pathname;
  const region = "us-east-005";
  const service = "s3";

  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = "UNSIGNED-PAYLOAD";

  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = `${method}\n${path}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;

  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(canonicalRequest));
  const canonicalRequestHash = Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${canonicalRequestHash}`;

  async function hmac(key: ArrayBuffer | Uint8Array, data: string) {
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      key,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    return await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
  }

  const kDate = await hmac(encoder.encode(`AWS4${secretKey}`), dateStamp);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, service);
  const kSigning = await hmac(kService, "aws4_request");
  const signatureBuffer = await hmac(kSigning, stringToSign);
  const signature = Array.from(new Uint8Array(signatureBuffer))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");

  return {
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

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

    const file: any = await env.DB.prepare(
      "SELECT id, name,display_name, r2_key, size, mime FROM files WHERE id = ?"
    )
      .bind(id)
      .first();

    if (!file) {
      return new Response(JSON.stringify({ error: `未找到文件 id=${id}` }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const accessKey = "005e608303e24140000000003";
    const secretKey = "K005d6yYcBkfuGbvb94hWHKBu9pjVGo";
    const bucket = "fmehe-b2";
    const endpoint = "https://s3.us-east-005.backblazeb2.com";

    const safeKey = file.r2_key
      .split("/")
      .map((seg: string) => encodeURIComponent(seg))
      .join("/");

    const b2Url = `${endpoint}/${encodeURIComponent(bucket)}/${safeKey}`;

    const authHeaders = await getB2Signature(accessKey, secretKey, "GET", b2Url);

    const res = await fetch(b2Url, {
      method: "GET",
      headers: authHeaders,
    });

    if (!res.ok) {
      const text = await res.text();
      return new Response(
        JSON.stringify({
          error: "B2 拉取失败",
          status: res.status,
          body: text.slice(0, 400),
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    const fileName = file.display_name || file.name;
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
        error: "下载异常",
        message: error?.message || String(error),
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
