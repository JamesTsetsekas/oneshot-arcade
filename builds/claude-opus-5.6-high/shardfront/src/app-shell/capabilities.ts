export interface Capability { ok: boolean; title: string; detail: string; renderer: string; maxTexture: number; software: boolean }

/** Checks what the game truly needs, before anything heavy is created. */
export function checkCapabilities(): Capability {
  const bad = (title: string, detail: string): Capability => ({ ok: false, title, detail, renderer: '', maxTexture: 0, software: false });
  if (typeof Worker === 'undefined') return bad('Web Workers are unavailable', 'The match simulation runs in a worker. Update your browser, or allow workers for this site.');
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
  if (!gl) return bad('WebGL 2 is unavailable', 'Shardfront draws its battlefield with WebGL 2. Turn on hardware acceleration in your browser settings, update your graphics driver, or open the game in a current version of Chrome, Edge or Firefox.');
  const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const half = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
  const attribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS) as number;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (maxTexture < 4096 || attribs < 16) return bad('This graphics device is too limited', `The game needs 4096-pixel textures and 16 vertex attributes. This device offers ${maxTexture} and ${attribs}.`);
  return { ok: true, title: '', detail: half ? '' : 'no float targets', renderer, maxTexture, software: /swiftshader|llvmpipe|software|basic render/i.test(renderer) };
}
