<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { PX_PER_MM } from '@/constants/erpWidgets'
import DomWidgetRenderer from './DomWidgetRenderer.vue'

const props = defineProps({
  page: { type: Object, required: true },
  widgets: { type: Array, required: true },
  selectedId: { type: String, default: null },
  zoom: { type: Number, default: 2 },
  showGrid: { type: Boolean, default: true },
  snapToGrid: { type: Boolean, default: true },
  gridSizeMm: { type: Number, default: 1 },
  sampleFlat: { type: Object, default: () => ({}) },
  previewWithSample: { type: Boolean, default: false },
})

const emit = defineEmits([
  'select',
  'update-widget',
  'commit-history',
  'delete-selected',
  'duplicate-selected',
  'undo',
  'redo',
])

const scale = computed(() => PX_PER_MM * props.zoom)
const canvasWidthPx = computed(() => Math.max(20, Number(props.page.widthMm || 50) * scale.value))
const canvasHeightPx = computed(() => Math.max(20, Number(props.page.heightMm || 30) * scale.value))

const gridStyle = computed(() => {
  if (!props.showGrid) return {}
  const stepPx = (props.gridSizeMm || 1) * scale.value
  const majorPx = stepPx * 5
  return {
    backgroundImage: `
      linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px),
      linear-gradient(to right, rgba(100,116,139,0.25) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(100,116,139,0.25) 1px, transparent 1px)
    `,
    backgroundSize: `${stepPx}px ${stepPx}px, ${stepPx}px ${stepPx}px, ${majorPx}px ${majorPx}px, ${majorPx}px ${majorPx}px`,
  }
})

const snapVal = (valMm) => {
  if (!props.snapToGrid) return Number(valMm.toFixed(2))
  const step = Math.max(0.25, Number(props.gridSizeMm) || 0.5)
  return Number((Math.round(valMm / step) * step).toFixed(2))
}

const interaction = ref(null)

const startDrag = (event, widget) => {
  if (event.button !== 0) return
  event.stopPropagation()
  emit('select', widget.id)
  if (widget.locked) return

  interaction.value = {
    mode: 'drag',
    id: widget.id,
    startX: event.clientX,
    startY: event.clientY,
    origLeft: Number(widget.leftMm) || 0,
    origTop: Number(widget.topMm) || 0,
    moved: false,
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
}

const startResize = (event, widget, handle) => {
  if (event.button !== 0 || widget.locked) return
  event.stopPropagation()
  interaction.value = {
    mode: 'resize',
    handle,
    id: widget.id,
    startX: event.clientX,
    startY: event.clientY,
    origLeft: Number(widget.leftMm) || 0,
    origTop: Number(widget.topMm) || 0,
    origW: Number(widget.widthMm) || 5,
    origH: Number(widget.heightMm) || 5,
    moved: false,
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
}

const onPointerMove = (event) => {
  const st = interaction.value
  if (!st) return

  const dxMm = (event.clientX - st.startX) / scale.value
  const dyMm = (event.clientY - st.startY) / scale.value
  if (Math.abs(dxMm) > 0.05 || Math.abs(dyMm) > 0.05) {
    st.moved = true
  }

  if (st.mode === 'drag') {
    emit('update-widget', st.id, {
      leftMm: snapVal(st.origLeft + dxMm),
      topMm: snapVal(st.origTop + dyMm),
    })
    return
  }

  if (st.mode === 'resize') {
    let nextLeft = st.origLeft
    let nextTop = st.origTop
    let nextW = st.origW
    let nextH = st.origH

    if (st.handle.includes('e')) nextW = Math.max(1, st.origW + dxMm)
    if (st.handle.includes('s')) nextH = Math.max(0.5, st.origH + dyMm)
    if (st.handle.includes('w')) {
      const candidateW = Math.max(1, st.origW - dxMm)
      nextLeft = st.origLeft + (st.origW - candidateW)
      nextW = candidateW
    }
    if (st.handle.includes('n')) {
      const candidateH = Math.max(0.5, st.origH - dyMm)
      nextTop = st.origTop + (st.origH - candidateH)
      nextH = candidateH
    }

    emit('update-widget', st.id, {
      leftMm: snapVal(nextLeft),
      topMm: snapVal(nextTop),
      widthMm: snapVal(nextW),
      heightMm: snapVal(nextH),
    })
  }
}

const onPointerUp = () => {
  const moved = interaction.value?.moved
  interaction.value = null
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  if (moved) {
    emit('commit-history')
  }
}

const selectionBoxStyle = (widget) => {
  const s = scale.value
  const rot = Number(widget.rotate || 0)
  return {
    left: `${(Number(widget.leftMm) || 0) * s}px`,
    top: `${(Number(widget.topMm) || 0) * s}px`,
    width: `${Math.max(1, Number(widget.widthMm) || 1) * s}px`,
    height: `${Math.max(0.5, Number(widget.heightMm) || 0.5) * s}px`,
    zIndex: (Number(widget.z) || 0) + 1000,
    transform: rot ? `rotate(${rot}deg)` : 'none',
    transformOrigin: 'center center',
    display: widget.visible === false ? 'none' : 'block',
  }
}

const handleKeyDown = (event) => {
  const tag = (event.target?.tagName || '').toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target?.isContentEditable) {
    return
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    if (event.shiftKey) emit('redo')
    else emit('undo')
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    emit('redo')
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
    event.preventDefault()
    emit('duplicate-selected')
    return
  }

  if (!props.selectedId) return
  const active = props.widgets.find((w) => w.id === props.selectedId)
  if (!active) return

  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    emit('delete-selected')
    return
  }

  if (active.locked) return
  const step = event.shiftKey ? 1 : 0.5
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    emit('update-widget', active.id, { leftMm: Number(((active.leftMm || 0) - step).toFixed(2)) }, true)
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    emit('update-widget', active.id, { leftMm: Number(((active.leftMm || 0) + step).toFixed(2)) }, true)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    emit('update-widget', active.id, { topMm: Number(((active.topMm || 0) - step).toFixed(2)) }, true)
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    emit('update-widget', active.id, { topMm: Number(((active.topMm || 0) + step).toFixed(2)) }, true)
  }
}

const rulerTicksX = computed(() => {
  const max = Math.ceil(Number(props.page.widthMm || 50))
  const list = []
  for (let mm = 0; mm <= max; mm += 5) {
    list.push({ mm, px: mm * scale.value })
  }
  return list
})

const rulerTicksY = computed(() => {
  const max = Math.ceil(Number(props.page.heightMm || 30))
  const list = []
  for (let mm = 0; mm <= max; mm += 5) {
    list.push({ mm, px: mm * scale.value })
  }
  return list
})

const handles = [
  { key: 'nw', cls: '-left-1 -top-1 cursor-nwse-resize' },
  { key: 'n', cls: 'left-1/2 -top-1 -translate-x-1/2 cursor-ns-resize' },
  { key: 'ne', cls: '-right-1 -top-1 cursor-nesw-resize' },
  { key: 'e', cls: '-right-1 top-1/2 -translate-y-1/2 cursor-ew-resize' },
  { key: 'se', cls: '-right-1 -bottom-1 cursor-nwse-resize' },
  { key: 's', cls: 'left-1/2 -bottom-1 -translate-x-1/2 cursor-ns-resize' },
  { key: 'sw', cls: '-left-1 -bottom-1 cursor-nesw-resize' },
  { key: 'w', cls: '-left-1 top-1/2 -translate-y-1/2 cursor-ew-resize' },
]

onMounted(() => window.addEventListener('keydown', handleKeyDown))
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
})
</script>

<template>
  <div
    class="checker-bg relative flex flex-1 items-center justify-center overflow-auto p-10"
    @pointerdown="emit('select', null)"
  >
    <div class="relative inline-block">
      <!-- Top Ruler (mm) -->
      <div
        class="pointer-events-none absolute -top-5 left-0 h-4 border-b border-slate-400 text-[9px] font-medium text-slate-600"
        :style="{ width: `${canvasWidthPx}px` }"
      >
        <div
          v-for="tick in rulerTicksX"
          :key="`rx-${tick.mm}`"
          class="absolute bottom-0 border-l border-slate-500 pl-0.5 leading-none"
          :style="{ left: `${tick.px}px` }"
        >
          {{ tick.mm }}
        </div>
      </div>

      <!-- Left Ruler (mm) -->
      <div
        class="pointer-events-none absolute -left-6 top-0 w-5 border-r border-slate-400 text-[9px] font-medium text-slate-600"
        :style="{ height: `${canvasHeightPx}px` }"
      >
        <div
          v-for="tick in rulerTicksY"
          :key="`ry-${tick.mm}`"
          class="absolute right-0.5 border-t border-slate-500 pr-0.5 leading-none"
          :style="{ top: `${tick.px}px` }"
        >
          {{ tick.mm }}
        </div>
      </div>

      <!-- Physical Label Surface (DOM/SVG) -->
      <div
        class="relative overflow-hidden shadow-xl ring-1 ring-slate-400"
        :style="{
          width: `${canvasWidthPx}px`,
          height: `${canvasHeightPx}px`,
          backgroundColor: page.backgroundColor || '#ffffff',
        }"
      >
        <!-- Grid Overlay -->
        <div
          v-if="showGrid"
          class="pointer-events-none absolute inset-0 z-0"
          :style="gridStyle"
        />

        <!-- Rendered DOM/SVG Widgets -->
        <DomWidgetRenderer
          v-for="w in widgets"
          :key="w.id"
          :widget="w"
          :zoom="zoom"
          :sample-flat="sampleFlat"
          :preview-with-sample="previewWithSample"
        />

        <!-- Interactive Hitboxes & Selection Handles -->
        <div
          v-for="w in widgets"
          :key="`hit-${w.id}`"
          class="absolute"
          :class="
            w.id === selectedId
              ? 'outline-2 outline-sky-500'
              : 'hover:outline hover:outline-sky-300/80'
          "
          :style="selectionBoxStyle(w)"
          @pointerdown="(e) => startDrag(e, w)"
        >
          <template v-if="w.id === selectedId && !w.locked">
            <span
              v-for="h in handles"
              :key="h.key"
              class="absolute h-2 w-2 rounded-xs border border-sky-600 bg-white shadow-xs"
              :class="h.cls"
              @pointerdown="(e) => startResize(e, w, h.key)"
            />
          </template>
        </div>
      </div>

      <!-- Dimension badge -->
      <div class="mt-2 flex items-center justify-between text-[11px] font-medium text-slate-600">
        <span>{{ page.widthMm }} x {{ page.heightMm }} mm ({{ page.printMode }})</span>
        <span>Zoom {{ Math.round(zoom * 100) }}%</span>
      </div>
    </div>
  </div>
</template>
