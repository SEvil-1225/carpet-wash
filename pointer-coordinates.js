// 指针坐标统一换算：标准 PointerEvent 的 clientX/Y 扣掉画布偏移后按显示宽高归一化。
// 禁止读取 event.canvasX / canvasY 这类非契约字段。
export function pointerToCanvasUV(event, canvas) {
  var rect = canvas.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  var x = (event.clientX - rect.left) / rect.width;
  var y = (event.clientY - rect.top) / rect.height;
  if (!isFinite(x) || !isFinite(y)) return null;
  return { x: x, y: y };
}
