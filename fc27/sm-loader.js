// Square Mile: the page host serves no .glb, so fc27's models come as glTF JSON (meshopt, binary as one
// data: URI) and are rebuilt into a GLB in memory here, then parsed: no data: fetch, no Draco worker.
(function () {
  function b64ToBytes(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function jsonToGlb(json) {
    const parts = []; let off = 0;
    const push = u => { parts.push(u); const o = off; off += u.length; const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(new Uint8Array(pad)); off += pad; } return o; };
    const buf = json.buffers[0]; push(b64ToBytes(buf.uri.slice(buf.uri.indexOf(',') + 1))); delete buf.uri;
    for (const img of json.images || []) if (img.uri && img.uri.startsWith('data:')) {
      const mime = img.uri.slice(5, img.uri.indexOf(';')), bytes = b64ToBytes(img.uri.slice(img.uri.indexOf(',') + 1));
      const o = push(bytes); json.bufferViews.push({ buffer: 0, byteOffset: o, byteLength: bytes.length });
      img.bufferView = json.bufferViews.length - 1; img.mimeType = mime; delete img.uri;
    }
    buf.byteLength = off;
    let js = new TextEncoder().encode(JSON.stringify(json)); const jp = (4 - js.length % 4) % 4;
    if (jp) { const t = new Uint8Array(js.length + jp).fill(0x20); t.set(js); js = t; }
    const total = 12 + 8 + js.length + 8 + off, out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20);
    let p = 20 + js.length; dv.setUint32(p, off, true); dv.setUint32(p + 4, 0x004E4942, true); p += 8;
    for (const u of parts) { out.set(u, p); p += u.length; }
    return out.buffer;
  }
  if (!window.THREE || !THREE.GLTFLoader) return;
  const L = THREE.GLTFLoader.prototype, load = L.load;
  L.load = function (url, onLoad, onProgress, onError) {
    if (!/\.glb$/i.test(url)) return load.call(this, url, onLoad, onProgress, onError);
    if (window.MeshoptDecoder && this.setMeshoptDecoder) this.setMeshoptDecoder(window.MeshoptDecoder);
    fetch(url.replace(/\.glb$/i, '.json'))
      .then(r => r.ok ? r.json() : Promise.reject(new Error(url + ' : HTTP ' + r.status)))
      .then(j => this.parse(jsonToGlb(j), '', onLoad, onError))
      .catch(e => { if (onError) onError(e); else console.error(e); });
  };
})();
