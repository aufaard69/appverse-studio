// Mock-only test; no live API, image generation or actual credentials.
import { build } from "esbuild";
import assert from "node:assert/strict";
const bundled = await build({
  entryPoints: ["src/api/openaiImages.ts"],
  bundle: true, platform: "node", format: "esm", write: false,
});
const { generateImage, editImage } = await import("data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].contents).toString("base64"));
const requests = [];
globalThis.fetch = async (url, request) => {
  requests.push({url, request});
  return new Response(JSON.stringify({data: [{url: "https://example.invalid/test.png"}]}), {
    headers: {"content-type": "application/json"}, status: 200,
  });
};
const base = {
  apiKey: "mock-test-key", baseUrl: "https://mock.invalid/v1",
  model: "tokenplan/appverse-image-uncensored", prompt: "A cute cat",
  size: "2048x1024", extraParams: {size: "4096x4096", seed: 7, _batchId: "test"},
};
await generateImage(base);
const generation = JSON.parse(requests[0].request.body);
assert.equal(generation.size, "1792x1024");
assert.equal(generation.seed, 7);
assert.equal(generation._batchId, undefined);
assert.match(requests[0].url, /\/images\/generations$/);
console.log("PASS Generate legacy size and advanced override");
const photo = new File([new Uint8Array([1,2,3])], "reference.png", {type: "image/png"});
await editImage({...base, size: "1024x2048", images: [photo]});
const edit = requests[1].request.body;
assert.deepEqual(edit.getAll("size"), ["1024x1792"]);
assert.equal(edit.get("image").name, photo.name);
assert.deepEqual(new Uint8Array(await edit.get("image").arrayBuffer()), new Uint8Array([1,2,3]));
assert.equal(edit.get("seed"), "7");
assert.equal(edit.get("_batchId"), null);
assert.match(requests[1].url, /\/images\/edits$/);
console.log("PASS Edit nearest allowed size; exactly one size field; reference bytes preserved");
await editImage({...base, size: "auto", images:[photo]});
assert.deepEqual(requests[2].request.body.getAll("size"), ["auto"]);
console.log("PASS Edit auto");
await generateImage({...base, model:"other-image", size:"4096x1024", extraParams:{}});
assert.equal(JSON.parse(requests[3].request.body).size, "4096x1024");
console.log("PASS Other model unchanged");
