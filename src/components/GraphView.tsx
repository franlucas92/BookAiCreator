"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { BookFile, FileType } from "@/lib/types";
import { buildRelations } from "@/lib/markdown";

const TYPE_COLORS: Record<FileType, string> = {
  bible: "#7c5cff",
  character: "#00d3a7",
  location: "#ffb454",
  chapter: "#4aa3ff",
  source: "#ff5c7c",
  note: "#8b93a7",
};

const TYPE_LABELS: Record<FileType, string> = {
  bible: "Biblia",
  character: "Personajes",
  location: "Lugares",
  chapter: "Capítulos",
  source: "Fuentes",
  note: "Notas",
};

interface Node {
  id: string;
  title: string;
  type: FileType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  deg: number;
}

export default function GraphView({
  files,
  onOpen,
}: {
  files: BookFile[];
  onOpen: (id: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [filter, setFilter] = useState<Set<FileType>>(new Set());
  const [hover, setHover] = useState<string | null>(null);
  const viewRef = useRef({ scale: 1, ox: 0, oy: 0, drag: false, lx: 0, ly: 0 });

  const edges = useMemo(() => buildRelations(files), [files]);

  const visibleFiles = useMemo(
    () => (filter.size ? files.filter((f) => filter.has(f.type)) : files),
    [files, filter],
  );

  const nodesRef = useRef<Map<string, Node>>(new Map());

  useEffect(() => {
    const ids = new Set(visibleFiles.map((f) => f.id));
    const deg = new Map<string, number>();
    for (const e of edges) {
      if (ids.has(e.from) && ids.has(e.to)) {
        deg.set(e.from, (deg.get(e.from) ?? 0) + 1);
        deg.set(e.to, (deg.get(e.to) ?? 0) + 1);
      }
    }
    const map = new Map<string, Node>();
    const prev = nodesRef.current;
    visibleFiles.forEach((f, i) => {
      const existing = prev.get(f.id);
      const angle = (i / visibleFiles.length) * Math.PI * 2;
      map.set(f.id, {
        id: f.id,
        title: f.title,
        type: f.type,
        x: existing?.x ?? Math.cos(angle) * 180 + (Math.random() - 0.5) * 40,
        y: existing?.y ?? Math.sin(angle) * 180 + (Math.random() - 0.5) * 40,
        vx: 0,
        vy: 0,
        deg: deg.get(f.id) ?? 0,
      });
    });
    nodesRef.current = map;
  }, [visibleFiles, edges]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;

    function resize() {
      const parent = canvas!.parentElement!;
      const dpr = window.devicePixelRatio || 1;
      canvas!.width = parent.clientWidth * dpr;
      canvas!.height = parent.clientHeight * dpr;
      canvas!.style.width = parent.clientWidth + "px";
      canvas!.style.height = parent.clientHeight + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    const activeEdges = edges.filter(
      (e) => nodesRef.current.has(e.from) && nodesRef.current.has(e.to),
    );

    function tick() {
      const nodes = [...nodesRef.current.values()];
      // Repulsión
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 0.01) {
            dx = Math.random();
            dy = Math.random();
            d2 = 1;
          }
          const f = 2200 / d2;
          const d = Math.sqrt(d2);
          a.vx += (dx / d) * f;
          a.vy += (dy / d) * f;
          b.vx -= (dx / d) * f;
          b.vy -= (dy / d) * f;
        }
      }
      // Resortes
      for (const e of activeEdges) {
        const a = nodesRef.current.get(e.from)!;
        const b = nodesRef.current.get(e.to)!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - 90) * 0.02;
        a.vx += (dx / d) * f;
        a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f;
        b.vy -= (dy / d) * f;
      }
      // Centrado + integración
      for (const n of nodes) {
        n.vx += -n.x * 0.003;
        n.vy += -n.y * 0.003;
        n.vx *= 0.85;
        n.vy *= 0.85;
        n.x += n.vx;
        n.y += n.vy;
      }
      draw(nodes);
      raf = requestAnimationFrame(tick);
    }

    function draw(nodes: Node[]) {
      const v = viewRef.current;
      const w = canvas!.clientWidth;
      const h = canvas!.clientHeight;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2 + v.ox, h / 2 + v.oy);
      ctx.scale(v.scale, v.scale);

      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(139,147,167,0.25)";
      for (const e of activeEdges) {
        const a = nodesRef.current.get(e.from)!;
        const b = nodesRef.current.get(e.to)!;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      for (const n of nodes) {
        const r = 5 + Math.min(n.deg, 6) * 1.6;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fillStyle = TYPE_COLORS[n.type];
        ctx.globalAlpha = hover && hover !== n.id ? 0.35 : 1;
        ctx.fill();
        ctx.globalAlpha = 1;
        if (n.id === hover) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#fff";
          ctx.stroke();
        }
        if (v.scale > 0.7 || n.deg > 1 || n.id === hover) {
          ctx.fillStyle = "#cdd3e0";
          ctx.font = "11px ui-sans-serif, system-ui";
          ctx.fillText(n.title, n.x + r + 3, n.y + 3);
        }
      }
      ctx.restore();
    }

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [edges, hover, visibleFiles]);

  function toGraphCoords(clientX: number, clientY: number) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const v = viewRef.current;
    const x = (clientX - rect.left - rect.width / 2 - v.ox) / v.scale;
    const y = (clientY - rect.top - rect.height / 2 - v.oy) / v.scale;
    return { x, y };
  }

  function nodeAt(clientX: number, clientY: number): Node | null {
    const { x, y } = toGraphCoords(clientX, clientY);
    for (const n of nodesRef.current.values()) {
      const r = 5 + Math.min(n.deg, 6) * 1.6 + 4;
      if ((n.x - x) ** 2 + (n.y - y) ** 2 <= r * r) return n;
    }
    return null;
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[var(--bg-soft)]">
      <canvas
        ref={canvasRef}
        className="block cursor-grab active:cursor-grabbing"
        onMouseDown={(e) => {
          const v = viewRef.current;
          v.drag = true;
          v.lx = e.clientX;
          v.ly = e.clientY;
        }}
        onMouseUp={() => (viewRef.current.drag = false)}
        onMouseLeave={() => {
          viewRef.current.drag = false;
          setHover(null);
        }}
        onMouseMove={(e) => {
          const v = viewRef.current;
          if (v.drag) {
            v.ox += e.clientX - v.lx;
            v.oy += e.clientY - v.ly;
            v.lx = e.clientX;
            v.ly = e.clientY;
          } else {
            const n = nodeAt(e.clientX, e.clientY);
            setHover(n?.id ?? null);
          }
        }}
        onClick={(e) => {
          const n = nodeAt(e.clientX, e.clientY);
          if (n) onOpen(n.id);
        }}
        onWheel={(e) => {
          const v = viewRef.current;
          const factor = e.deltaY < 0 ? 1.1 : 0.9;
          v.scale = Math.max(0.2, Math.min(3, v.scale * factor));
        }}
      />

      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
        {(Object.keys(TYPE_LABELS) as FileType[]).map((t) => {
          const active = filter.size === 0 || filter.has(t);
          return (
            <button
              key={t}
              onClick={() =>
                setFilter((f) => {
                  const n = new Set(f);
                  n.has(t) ? n.delete(t) : n.add(t);
                  return n;
                })
              }
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                active
                  ? "border-[var(--border)] bg-[var(--panel)]"
                  : "border-transparent bg-transparent opacity-40"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: TYPE_COLORS[t] }}
              />
              {TYPE_LABELS[t]}
            </button>
          );
        })}
      </div>
      <div className="absolute bottom-3 right-3 text-[11px] text-[var(--muted)]">
        Rueda para zoom · arrastra para mover · clic en un nodo para abrir
      </div>
    </div>
  );
}
