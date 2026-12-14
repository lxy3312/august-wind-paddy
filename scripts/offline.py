#!/usr/bin/env python3
"""Build a one-file HTML theatre from a local esbuild browser IIFE."""
from pathlib import Path
import base64, json, mimetypes, re, sys
ROOT=Path(__file__).resolve().parents[1]
def read(p): return (ROOT/p).read_text(encoding="utf-8")
def uri(p):
    f=ROOT/p
    return f"data:{mimetypes.guess_type(f)[0]};base64,"+base64.b64encode(f.read_bytes()).decode()
def dash(s): return re.sub(r"</script",r"<\\/script",s,flags=re.I)
src=read("index.html")
src=re.sub(r"<link[^>]+href=[\"']style\.css[\"'][^>]*>","<style>"+read("style.css")+"</style>",src,flags=re.I)
src=re.sub(r"<link[^>]+rel=[\"']preload[\"'][^>]+headphones\.png[^>]*>","",src,flags=re.I)
src=re.sub(r"<script[^>]+src=[\"']js/(?:hud\.js|audio\.js|main3d\.js)[\"'][^>]*></script>","",src,flags=re.I)
portrait=uri("assets/headphones.png")
sky=uri("assets/sky.webp") if (ROOT/"assets/sky.webp").exists() else None
fallback=[read("js/"+n+".js").replace("'assets/headphones.png'","globalThis.AUGUST_INLINE.portrait") for n in ("world","film","scene")]
bundled=Path(sys.argv[1]).read_text(encoding="utf-8")
if sky: bundled=re.sub(r"""(['"])assets/sky\.webp\1""","globalThis.AUGUST_INLINE.sky",bundled)
setup="globalThis.AUGUST_INLINE="+json.dumps(dict(portrait=portrait,sky=sky,fallback=fallback),ensure_ascii=False,separators=(",",":"))+";"
payload="\n<script>"+dash(setup)+"</script>\n<script>"+dash(read("js/hud.js"))+"</script>\n<script>"+dash(read("js/audio.js"))+"</script>\n<script>"+dash(bundled)+"</script>\n"
dst=Path(sys.argv[2]);dst.parent.mkdir(parents=True,exist_ok=True)
dst.write_text(src.replace("</body>",payload+"</body>"),encoding="utf-8")
print(dst,dst.stat().st_size,"bytes")
