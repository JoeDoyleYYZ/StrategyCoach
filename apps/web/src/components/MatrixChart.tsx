import { useMemo, useState } from "react";
import type { MatrixPayload } from "@strategy-coach/shared";
import { AXIS_LABELS, HORIZON_COLORS } from "@strategy-coach/shared";

interface MatrixChartProps {
  payload: MatrixPayload;
  draggable?: boolean;
  onPointMove?: (taskId: string, x: number, y: number) => void;
}

const PLOT = { left: 56, top: 24, width: 320, height: 320 };

function toPixel(x: number, y: number): { px: number; py: number } {
  return {
    px: PLOT.left + x * PLOT.width,
    py: PLOT.top + (1 - y) * PLOT.height,
  };
}

function fromPixel(px: number, py: number): { x: number; y: number } {
  const x = Math.min(1, Math.max(0, (px - PLOT.left) / PLOT.width));
  const y = Math.min(1, Math.max(0, 1 - (py - PLOT.top) / PLOT.height));
  return { x, y };
}

export function MatrixChart({
  payload,
  draggable = false,
  onPointMove,
}: MatrixChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [localPoints, setLocalPoints] = useState(payload.tasks);

  const points = useMemo(() => {
    if (draggingId) return localPoints;
    return payload.tasks;
  }, [draggingId, localPoints, payload.tasks]);

  const legend = payload.legend ?? HORIZON_COLORS;
  const axisLabels = payload.axisLabels ?? AXIS_LABELS;

  function handlePointerDown(taskId: string, e: React.PointerEvent<SVGCircleElement>) {
    if (!draggable) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingId(taskId);
    setLocalPoints(payload.tasks);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingId || !draggable) return;
    const { x, y } = fromPixel(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
    setLocalPoints((prev) =>
      prev.map((p) => (p.taskId === draggingId ? { ...p, x, y } : p)),
    );
  }

  function handlePointerUp() {
    if (!draggingId || !draggable) return;
    const moved = localPoints.find((p) => p.taskId === draggingId);
    if (moved && onPointMove) {
      onPointMove(moved.taskId, moved.x, moved.y);
    }
    setDraggingId(null);
  }

  const svgWidth = PLOT.left + PLOT.width + 24;
  const svgHeight = PLOT.top + PLOT.height + 48;

  return (
    <div className="matrix-chart">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="matrix-svg"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <defs>
          <linearGradient id="matrix-bg" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffebee" />
            <stop offset="100%" stopColor="#e8f5e9" />
          </linearGradient>
        </defs>

        <rect
          x={PLOT.left}
          y={PLOT.top}
          width={PLOT.width}
          height={PLOT.height}
          fill="url(#matrix-bg)"
          stroke="#ccc"
          rx={4}
        />

        <line
          x1={PLOT.left + PLOT.width / 2}
          y1={PLOT.top}
          x2={PLOT.left + PLOT.width / 2}
          y2={PLOT.top + PLOT.height}
          stroke="#ddd"
          strokeDasharray="4 4"
        />
        <line
          x1={PLOT.left}
          y1={PLOT.top + PLOT.height / 2}
          x2={PLOT.left + PLOT.width}
          y2={PLOT.top + PLOT.height / 2}
          stroke="#ddd"
          strokeDasharray="4 4"
        />

        <text
          x={PLOT.left + PLOT.width / 2}
          y={svgHeight - 8}
          textAnchor="middle"
          className="axis-label"
        >
          {axisLabels.x} →
        </text>
        <text
          x={16}
          y={PLOT.top + PLOT.height / 2}
          textAnchor="middle"
          transform={`rotate(-90 16 ${PLOT.top + PLOT.height / 2})`}
          className="axis-label"
        >
          {axisLabels.y} →
        </text>

        {points.map((point) => {
          const { px, py } = toPixel(point.x, point.y);
          const color = legend[point.horizon]?.color ?? "#666";
          const isHovered = hoveredId === point.taskId;
          const isDragging = draggingId === point.taskId;

          return (
            <g key={point.taskId}>
              <circle
                cx={px}
                cy={py}
                r={isHovered || isDragging ? 10 : 8}
                fill={color}
                stroke="#fff"
                strokeWidth={2}
                style={{ cursor: draggable ? "grab" : "default" }}
                onPointerDown={(e) => handlePointerDown(point.taskId, e)}
                onMouseEnter={() => setHoveredId(point.taskId)}
                onMouseLeave={() => setHoveredId(null)}
              />
              {(isHovered || isDragging) && (
                <g>
                  <rect
                    x={px + 12}
                    y={py - 28}
                    width={Math.min(point.label.length * 7 + 16, 160)}
                    height={44}
                    rx={4}
                    fill="#1a1a2e"
                    opacity={0.92}
                  />
                  <text x={px + 18} y={py - 12} fill="#fff" fontSize={11}>
                    {point.label.length > 20
                      ? `${point.label.slice(0, 20)}…`
                      : point.label}
                  </text>
                  <text x={px + 18} y={py + 2} fill="#ccc" fontSize={10}>
                    {legend[point.horizon]?.label ?? point.horizon}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      <ul className="matrix-legend">
        {Object.entries(legend).map(([horizon, { color, label }]) => (
          <li key={horizon}>
            <span className="legend-swatch" style={{ background: color }} />
            {label}
          </li>
        ))}
      </ul>

      {draggable && (
        <p className="matrix-hint">Drag markers to adjust placement (persists on drop).</p>
      )}
    </div>
  );
}

export function demoMatrixPayload(): MatrixPayload {
  return {
    tasks: [
      { taskId: "1", x: 0.2, y: 0.3, horizon: "short", label: "Weekly standup" },
      { taskId: "2", x: 0.7, y: 0.8, horizon: "long", label: "Product roadmap" },
      { taskId: "3", x: 0.5, y: 0.5, horizon: "medium", label: "Team hiring" },
      { taskId: "4", x: 0.85, y: 0.4, horizon: "very_long", label: "Platform strategy" },
    ],
    axisLabels: AXIS_LABELS,
    legend: HORIZON_COLORS,
  };
}
