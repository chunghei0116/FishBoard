import type { Species } from "@/data/types";
import { privateUser, mutationOrigin } from "@/lib/firebase-auth";
import { fail, FishlogError } from "@/lib/fishlog-env";
import { listDocuments } from "@/lib/firestore";
import { createIdentifyThrottle, identifyFish } from "@/lib/fish-identify";

export const maxDuration = 60;

const throttle = createIdentifyThrottle();

async function boundedForm(request: Request) {
  if (!request.body) throw new FishlogError("請上載魚相。");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4 * 1024 * 1024) {
      await reader.cancel();
      throw new FishlogError("相片大小超過上限。", 413);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new Request(request.url, {
    method: "POST",
    headers: { "Content-Type": request.headers.get("content-type") || "" },
    body: bytes,
  }).formData();
}

export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const { uid } = await privateUser();
    throttle(uid);

    const form = await boundedForm(request);
    const photo = form.get("photo");
    if (!(photo instanceof File) || !photo.size) {
      throw new FishlogError("請提供魚相作辨識。", 400);
    }

    const existingSpecies = (await listDocuments(uid, "species").catch(
      () => [],
    )) as Species[];

    const result = await identifyFish(photo, existingSpecies);
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof FishlogError && error.status === 429) {
      return Response.json(
        { error: error.message },
        {
          status: 429,
          headers: { "Cache-Control": "no-store", "Retry-After": "60" },
        },
      );
    }
    return fail(error);
  }
}
